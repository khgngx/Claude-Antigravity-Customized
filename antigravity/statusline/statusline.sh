#!/bin/bash
# Antigravity CLI (agy) status line: same look as the Claude Code one (folder, git branch,
# then model | context | session | reset), and kept live while you are idle.
#
# agy has no refresh-interval setting: it re-runs this command only on its own events. It does
# re-run it on SIGWINCH, so the first call from each agy process starts one background ticker
# that sends SIGWINCH to that process every AGY_STATUSLINE_REFRESH seconds (default 3) and
# exits with it.
set -u

dir="$HOME/.gemini/antigravity-cli/statusline"
refresh_seconds="${AGY_STATUSLINE_REFRESH:-3}"
agy_pid="$PPID"

start_ticker() {
  case "$(ps -o comm= -p "$agy_pid" 2>/dev/null)" in
    *antigravity*) ;;
    *) return 0 ;; # not run by agy (e.g. by hand): nothing to keep alive
  esac
  local lock="$dir/tickers/$agy_pid"
  mkdir -p "$dir/tickers"
  # mkdir is atomic: only the first status line call of this agy process wins the lock.
  mkdir "$lock" 2>/dev/null || return 0
  nohup /bin/bash -c '
    agy_pid=$1; lock=$2; seconds=$3
    trap "rmdir \"$lock\" 2>/dev/null" EXIT
    while kill -0 "$agy_pid" 2>/dev/null; do
      sleep "$seconds"
      kill -WINCH "$agy_pid" 2>/dev/null || break
    done
  ' _ "$agy_pid" "$lock" "$refresh_seconds" >/dev/null 2>&1 &
  # Locks left by tickers that were killed: their agy process is gone.
  for stale in "$dir"/tickers/*; do
    [ -d "$stale" ] && ! kill -0 "${stale##*/}" 2>/dev/null && rmdir "$stale" 2>/dev/null
  done
}
start_ticker

input="$(cat)"
cwd="$(printf '%s' "$input" | /usr/bin/jq -r '.workspace.current_dir // .cwd // empty' 2>/dev/null)"
printf '\033[44;38;5;254m %s \033[0m' "${cwd/#$HOME/~}"
if [ -n "$cwd" ] && branch=$(git -C "$cwd" --no-optional-locks symbolic-ref --short HEAD 2>/dev/null ||
  git -C "$cwd" --no-optional-locks rev-parse --short HEAD 2>/dev/null); then
  if [ -n "$(git -C "$cwd" --no-optional-locks status --porcelain 2>/dev/null)" ]; then bg=43; else bg=42; fi
  printf '\033[%s;30m @ %s \033[0m' "$bg" "$branch"
fi
usage="$(printf '%s' "$input" | node "$dir/statusline.cjs" 2>/dev/null)"
[ -n "$usage" ] && printf ' %s' "$usage"
exit 0
