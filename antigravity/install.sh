#!/bin/bash
# Applies the Antigravity (CLI + IDE) settings in this folder to the current user.
#   ./antigravity/install.sh [--dry-run] [--no-notifier] [--no-ide]
# Needs STITCH_API_KEY in the environment to configure the StitchMCP server.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(dirname "$here")"
dry=0 do_notifier=1 do_ide=1
for arg in "$@"; do
  case "$arg" in
    --dry-run) dry=1 ;; --no-notifier) do_notifier=0 ;; --no-ide) do_ide=0 ;;
    -h|--help) sed -n '2,4p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done
# shellcheck source=../lib/common.sh
. "$repo/lib/common.sh"
need_jq
g="$HOME/.gemini"; cli="$g/antigravity-cli"
say "== Antigravity =="
command -v node >/dev/null || say "warn: node not found; the status line usage segment will be empty"

merge_json "$g/config/config.json" "$here/config.userSettings.json" "$MERGE_DEEP"
merge_json "$g/config/hooks.json" "$here/hooks.json" "$MERGE_DEEP"
merge_json "$g/settings.json" "$here/gemini/settings.json" "$MERGE_DEEP"

# agy does not expand $HOME inside settings values, so __HOME__ is substituted here.
rendered="$(mktemp)"; trap 'rm -f "$rendered"' EXIT
sed "s|__HOME__|$HOME|g" "$here/settings.json" > "$rendered"
merge_json "$cli/settings.json" "$rendered" '
  ($a * $b)
  | .permissions.allow = ((($a.permissions.allow // []) + ($b.permissions.allow // [])) | unique)
  | .trustedWorkspaces = ((($a.trustedWorkspaces // []) + ($b.trustedWorkspaces // [])) | unique)'
[ "$dry" -eq 1 ] || chmod 600 "$cli/settings.json"

install_file "$here/statusline/statusline.sh" "$cli/statusline/statusline.sh" 755
install_file "$here/statusline/statusline.cjs" "$cli/statusline/statusline.cjs"

if [ -n "${STITCH_API_KEY:-}" ]; then
  mcp="$(mktemp)"
  sed "s|__STITCH_API_KEY__|$STITCH_API_KEY|" "$here/mcp_config.template.json" > "$mcp"
  merge_json "$g/config/mcp_config.json" "$mcp" "$MERGE_DEEP"
  rm -f "$mcp"
  [ "$dry" -eq 1 ] || chmod 600 "$g/config/mcp_config.json"
else
  say "info: StitchMCP skipped. It is optional and the only part that needs an API key; everything else is installed."
  say "      To enable it later: STITCH_API_KEY=... ./antigravity/install.sh"
fi

# The finish banner is shared with Claude Code; agy's Stop hook calls ~/.claude/notifier/notify.sh.
if [ "$do_notifier" -eq 1 ] && [ ! -x "$HOME/.claude/notifier/notify.sh" ]; then
  args=(--notifier-only); [ "$dry" -eq 1 ] && args+=(--dry-run)
  INSTALL_STAMP="$stamp" "$repo/claude/install.sh" "${args[@]}"
fi

if [ "$do_ide" -eq 1 ]; then
  ide="$HOME/.antigravity/antigravity/bin/antigravity"
  if [ -x "$ide" ] && "$ide" --version >/dev/null 2>&1; then
    say "-- Antigravity IDE extensions"
    while IFS= read -r ext; do [ -n "$ext" ] && run "$ide" --install-extension "$ext" >/dev/null || true; done < "$here/ide/extensions.txt"
  else
    say "note: Antigravity IDE launcher not runnable -> skipped extensions (list: antigravity/ide/extensions.txt)"
  fi
fi

say ""
[ "$dry" -eq 1 ] && say "Dry run: nothing changed." || say "Antigravity done. Backups: $backup"
