# Shared helpers for claude/install.sh and antigravity/install.sh. Source this, do not run it.
# Callers set: repo (repo root), dry (0|1).

stamp="${INSTALL_STAMP:-$(date +%Y%m%d-%H%M%S)}"
backup="$HOME/.claude-agy-backup/$stamp"

say() { printf '%s\n' "$*"; }
run() { if [ "$dry" -eq 1 ]; then say "[dry-run] $*"; else "$@"; fi; }

need_jq() { command -v jq >/dev/null || { echo "jq is required (brew install jq)" >&2; exit 1; }; }

# Copies the current version of a file into the backup folder.
backup_file() {
  [ -e "$1" ] || return 0
  local rel="${1#$HOME/}"
  run mkdir -p "$backup/$(dirname "$rel")"
  run cp -p "$1" "$backup/$rel"
}

# merge_json <target> <repo-file> <jq-program using $a=existing and $b=repo>
# Atomic write; creates the target if missing; keeps the target's file mode.
merge_json() {
  local target="$1" source="$2" program="$3" tmp mode
  if [ "$dry" -eq 1 ]; then say "[dry-run] merge $source -> $target"; return 0; fi
  mkdir -p "$(dirname "$target")"
  [ -f "$target" ] || echo '{}' > "$target"
  backup_file "$target"
  mode="$(stat -f %Lp "$target")"
  tmp="$(mktemp "$target.XXXXXX")"
  if ! jq -s --from-file <(printf '.[0] as $a | .[1] as $b | %s' "$program") "$target" "$source" > "$tmp"; then
    rm -f "$tmp"; echo "merge failed for $target (left untouched)" >&2; return 1
  fi
  chmod "$mode" "$tmp"
  mv "$tmp" "$target"
  say "merged  $target"
}

# install_file <src> <dest> [mode]  (skips identical files, backs up different ones)
install_file() {
  [ -e "$2" ] && cmp -s "$1" "$2" && return 0
  backup_file "$2"
  run mkdir -p "$(dirname "$2")"
  run cp "$1" "$2"
  [ -z "${3:-}" ] || run chmod "$3" "$2"
  [ "$dry" -eq 1 ] || say "copied  $2"
}

# Common merge programs.
MERGE_DEEP='$a * $b'
MERGE_DEEP_UNION_ARRAYS='
  ($a * $b)
  | .permissions.allow = ((($a.permissions.allow // []) + ($b.permissions.allow // [])) | unique)'
