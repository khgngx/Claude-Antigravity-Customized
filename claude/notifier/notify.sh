#!/bin/bash
# Called in the background by an agent's "finished" hook, with the hook's JSON on stdin:
#   - Claude Code Stop hook:  CLAUDE_PID=$PPID notify.sh
#   - Antigravity (agy) Stop hook: NOTIFY_SOURCE=agy AGENT_PID=$PPID notify.sh
# It then:
#   1. pulses the finished terminal green once, right away, so you can see which one finished;
#   2. (VS Code) drops a pending marker so the "claude-terminal-focus" extension flashes that
#      terminal again the first time you open it;
#   3. posts a native banner through ClaudeCodeNotifier.app that takes you back there on click.
# If the banner fails for any reason it still plays the sound, so a finished reply is never
# silent. Every outcome is logged to notifier.log.
set -u

notifier_dir="$HOME/.claude/notifier"
app="${CLAUDE_NOTIFIER_APP:-$notifier_dir/ClaudeCodeNotifier.app}"
log_file="$notifier_dir/notifier.log"
pending_dir="$notifier_dir/pending"
sound="/System/Library/Sounds/Glass.aiff"
seconds="${CLAUDE_NOTIFIER_SECONDS:-1.5}"
source_name="${NOTIFY_SOURCE:-claude}"
agent_pid="${AGENT_PID:-${CLAUDE_PID:-}}"

log() { printf '%s %s\n' "$(date -u '+%Y-%m-%d %H:%M:%S +0000')" "$1" >> "$log_file"; }

payload="$(cat)"
json() { printf '%s' "$payload" | /usr/bin/jq -r "$1" 2>/dev/null; }
cwd="$(json '.cwd // empty')"
project="${cwd##*/}"

case "$source_name" in
  agy)
    title="Antigravity CLI"
    # A banner's icon is the icon of the app that posts it, so agy gets its own notifier app.
    app="${AGY_NOTIFIER_APP:-$notifier_dir/AntigravityNotifier.app}"
    # Only a normal finish or an error is worth a banner; a cancel is something you just did.
    reason="$(json '.terminationReason // empty')"
    idle="$(json '.fullyIdle // false')"
    if [ "$reason" = "ERROR" ]; then
      message="Gặp lỗi${project:+ ở $project}"
    elif [ "$reason" = "NO_TOOL_CALL" ] && [ "$idle" = "true" ]; then
      message="Đã trả lời xong${project:+ ở $project}"
    else
      exit 0
    fi
    ;;
  *)
    title="Claude Code"
    message="Đã trả lời xong${project:+ ở $project}"
    ;;
esac

# Where this session lives: the agent (or its nearest ancestor) that owns a terminal, and that
# process's parent shell, which is what VS Code reports as the terminal's processId.
host_bundle="${__CFBundleIdentifier:-}"
iterm_session="${ITERM_SESSION_ID:-}"
tty=""
shell_pid=""
pid="$agent_pid"
while [[ "$pid" =~ ^[0-9]+$ ]] && [ "$pid" -gt 1 ]; do
  tty_name="$(ps -o tty= -p "$pid" 2>/dev/null | tr -d ' ')"
  parent="$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d ' ')"
  if [[ "$tty_name" =~ ^ttys[0-9]+$ ]]; then
    tty="/dev/$tty_name"
    shell_pid="$parent"
    break
  fi
  pid="$parent"
done

# One quick green pulse on the finished terminal: the background of the whole pane in VS Code,
# the prompt (cursor) row in iTerm2.
pulse_once() {
  [ -w "$tty" ] || return 0
  if [ "$host_bundle" = "com.googlecode.iterm2" ]; then
    printf '\033]1337;HighlightCursorLine=true\007' > "$tty"
    /bin/sleep 0.4
    printf '\033]1337;HighlightCursorLine=false\007' > "$tty"
  else
    printf '\033]11;#c8f2c8\007' > "$tty"
    /bin/sleep 0.4
    printf '\033]111\007' > "$tty"
  fi
}
pulse_once &

if [ "$host_bundle" = "com.microsoft.VSCode" ] && [ -n "$tty" ] && [ -n "$shell_pid" ]; then
  mkdir -p "$pending_dir"
  # Write then rename, so the extension's file watcher never reads a half-written file.
  printf '{"tty":"%s","finishedAt":%s}\n' "$tty" "$(date +%s)" > "$pending_dir/$shell_pid.tmp" &&
    mv "$pending_dir/$shell_pid.tmp" "$pending_dir/$shell_pid.json"
fi

# Keep the log small: last 200 lines.
if [ -f "$log_file" ] && [ "$(wc -l < "$log_file")" -gt 400 ]; then
  tail -n 200 "$log_file" > "$log_file.tmp" && mv "$log_file.tmp" "$log_file"
fi

lines_before=$(wc -l < "$log_file" 2>/dev/null || echo 0)

# -W waits until the app exits, so its own log line is written before we look.
if ! /usr/bin/open -n -W -g "$app" --args \
  "$message" "$seconds" "$host_bundle" "$shell_pid" "$tty" "$iterm_session" "$title" 2>/dev/null; then
  log "fallback: could not launch $app"
  /usr/bin/afplay "$sound" &
  exit 0
fi

if ! tail -n +"$((lines_before + 1))" "$log_file" 2>/dev/null | grep -q "^.* posted: "; then
  log "fallback: banner not shown (see line above); played sound only"
  /usr/bin/afplay "$sound" &
fi
exit 0
