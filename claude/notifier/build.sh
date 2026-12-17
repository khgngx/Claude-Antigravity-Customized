#!/bin/bash
# Compiles the two notifier apps (Claude Code + Antigravity CLI) from one Swift source.
# The banner icon is the icon of the app that posts it, so each agent gets its own .app.
#
# Usage: build.sh <repo-notifier-dir> <install-dir>
#   e.g. build-notifier.sh ./claude/notifier ~/.claude/notifier
set -euo pipefail

src_dir="${1:?repo notifier dir}"
out_dir="${2:?install dir}"

command -v swiftc >/dev/null || { echo "swiftc not found (install Xcode Command Line Tools: xcode-select --install)" >&2; exit 1; }

# build_app <AppName> <Executable> <Bundle id> <Display name> <icon file>
build_app() {
  local app="$out_dir/$1.app" exe="$2" bundle_id="$3" display="$4" icon="$5"
  rm -rf "$app"
  mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
  swiftc -O "$src_dir/ClaudeCodeNotifier.swift" -o "$app/Contents/MacOS/$exe"
  cp "$icon" "$app/Contents/Resources/AppIcon.icns"
  cat > "$app/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>$bundle_id</string>
  <key>CFBundleName</key><string>$display</string>
  <key>CFBundleDisplayName</key><string>$display</string>
  <key>CFBundleExecutable</key><string>$exe</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSUIElement</key><true/>
  <key>LSMinimumSystemVersion</key><string>11.0</string>
</dict></plist>
PLIST
  # Ad-hoc signature: required for UNUserNotificationCenter on Apple Silicon.
  codesign --force --sign - "$app" >/dev/null 2>&1
  echo "built $app"
}

mkdir -p "$out_dir"
build_app ClaudeCodeNotifier  ClaudeCodeNotifier  local.claude-code.notifier "Claude Code"     "$src_dir/icons/claude.icns"
build_app AntigravityNotifier AntigravityNotifier local.antigravity.notifier  "Antigravity CLI" "$src_dir/icons/antigravity.icns"
