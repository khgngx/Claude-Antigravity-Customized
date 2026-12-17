#!/bin/bash
# Installs both halves. Run one folder's install.sh to install only that side.
#   ./install.sh [--dry-run]   (for other flags run claude/install.sh or antigravity/install.sh directly)
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export INSTALL_STAMP="$(date +%Y%m%d-%H%M%S)"
args=(); for a in "$@"; do [ "$a" = "--dry-run" ] && args+=(--dry-run); done
"$here/claude/install.sh" "${args[@]+"${args[@]}"}"
echo
"$here/antigravity/install.sh" "${args[@]+"${args[@]}"}"
