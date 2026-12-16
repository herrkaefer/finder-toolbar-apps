#!/bin/zsh
set -euo pipefail

cd "$(dirname "$0")"

APP="OpenWithAntigravity.app"
SCRIPT="OpenWithAntigravity.scpt"
ICON="OpenWithAntigravity.icns"

rm -rf "$APP"
osacompile -o "$APP" main.applescript
osacompile -o "$SCRIPT" main.applescript

cp open_folder.js "$APP/Contents/Resources/open_folder.js"
cp "$ICON" "$APP/Contents/Resources/applet.icns"

rm -f "$APP/Contents/Resources/Assets.car"
plutil -remove CFBundleIconName "$APP/Contents/Info.plist" 2>/dev/null || true
plutil -replace CFBundleIdentifier -string com.apple.ScriptEditor.id.OpenWithAntigravity "$APP/Contents/Info.plist"
plutil -replace CFBundleShortVersionString -string 1.0 "$APP/Contents/Info.plist"

codesign --force --deep --sign - "$APP"
