#!/bin/bash
# Applies the Claude Code + Claude desktop settings in this folder to the current user.
#   ./claude/install.sh [--dry-run] [--no-notifier] [--no-mods] [--no-desktop] [--notifier-only]
# JSON files are merged (repo wins) and every replaced file is backed up first.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(dirname "$here")"
dry=0 do_notifier=1 do_mods=1 do_desktop=1 notifier_only=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) dry=1 ;; --no-notifier) do_notifier=0 ;; --no-mods) do_mods=0 ;;
    --no-desktop) do_desktop=0 ;; --notifier-only) notifier_only=1 ;;
    -h|--help) sed -n '2,4p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done
# shellcheck source=../lib/common.sh
. "$repo/lib/common.sh"
need_jq
c="$HOME/.claude"

install_notifier() {
  local n="$c/notifier"
  say "-- notifier (finish banner + terminal flash; shared with Antigravity CLI)"
  install_file "$here/notifier/notify.sh" "$n/notify.sh" 755
  run mkdir -p "$n/pending"
  if command -v swiftc >/dev/null; then
    run "$here/notifier/build.sh" "$here/notifier" "$n"
  else
    say "warn: swiftc missing -> banner apps not built (xcode-select --install, then re-run); notify.sh falls back to a sound"
  fi
  if command -v code >/dev/null; then
    run code --install-extension "$here/notifier/vscode-extension/claude-terminal-focus-0.0.1.vsix" --force >/dev/null
    say "installed VS Code extension claude-terminal-focus"
  else
    say "note: 'code' CLI not on PATH -> skipped the VS Code terminal-focus extension"
  fi
}

if [ "$notifier_only" -eq 1 ]; then install_notifier; exit 0; fi

say "== Claude Code =="
command -v node >/dev/null || say "warn: node not found; the status line usage segment will be empty"
install_file "$here/CLAUDE.md" "$c/CLAUDE.md"
install_file "$here/statusline.cjs" "$c/statusline.cjs"
for theme in "$here"/themes/*.json; do install_file "$theme" "$c/themes/$(basename "$theme")"; done

# Objects deep-merge; hook arrays are unioned per event so your other hooks survive.
merge_json "$c/settings.json" "$here/settings.json" '
  ($a * $b)
  | .hooks = (reduce (($b.hooks // {}) | keys[]) as $k (($a.hooks // {});
      .[$k] = (((.[$k] // []) + $b.hooks[$k]) | unique)))'
merge_json "$c/settings.local.json" "$here/settings.local.json" "$MERGE_DEEP_UNION_ARRAYS"
[ "$dry" -eq 1 ] || chmod 600 "$c/settings.json"
# Only a few UI preferences: ~/.claude.json also holds your login and must not be replaced.
[ -f "$HOME/.claude.json" ] && merge_json "$HOME/.claude.json" "$here/claude.json.prefs.json" "$MERGE_DEEP"

[ "$do_notifier" -eq 1 ] && install_notifier

if [ "$do_mods" -eq 1 ]; then
  say "-- Claude desktop mods (agy-look, sticky-header, session-label)"
  for mod in "$here"/dev-mods/*/; do
    name="$(basename "$mod")"; dest="$c/dev-mods/$(cat "$mod/.mod-uuid")/$name"
    run mkdir -p "$dest"
    run rsync -a --exclude .mod-uuid "$mod" "$dest/"
    [ "$dry" -eq 1 ] || say "copied  $dest"
  done
fi

if [ "$do_desktop" -eq 1 ]; then
  app="$HOME/Library/Application Support/Claude"
  if [ ! -d "$app" ]; then
    say "note: Claude desktop app data not found -> skipped desktop preferences"
  elif ps -axo comm= | grep -q "Claude.app/Contents/MacOS/Claude$" && [ "$dry" -eq 0 ]; then
    say "note: Claude desktop is running and would overwrite changes -> quit Claude desktop and re-run this script to apply desktop preferences"
  else
    say "-- Claude desktop preferences"
    merge_json "$app/config.json" "$here/desktop/config.subset.json" "$MERGE_DEEP"
    merge_json "$app/claude_desktop_config.json" "$here/desktop/claude_desktop_config.subset.json" "$MERGE_DEEP"
  fi
fi

say ""
[ "$dry" -eq 1 ] && say "Dry run: nothing changed." || say "Claude done. Backups: $backup"
