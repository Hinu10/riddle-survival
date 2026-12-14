#!/bin/sh
# RIDDLE SURVIVAL の macOS アプリを作る。
#   sh macos/build.sh            → release/RIDDLE SURVIVAL.app を作る
#   sh macos/build.sh --install  → 完成品を ~/Applications へ移動する
set -eu
cd "$(dirname "$0")/.."
ROOT=$(pwd)
APP="$ROOT/release/RIDDLE SURVIVAL.app"
WORK="$ROOT/release/.build"
VERSION=$(node -p "require('./package.json').version")

echo "▶ ゲームを本番ビルド"
npm run build --silent

echo "▶ アプリ本体をコンパイル"
rm -rf "$APP" "$WORK"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$WORK"
swiftc -O -target arm64-apple-macos13.0 -o "$WORK/app-arm64" macos/main.swift
swiftc -O -target x86_64-apple-macos13.0 -o "$WORK/app-x86_64" macos/main.swift
lipo -create -output "$APP/Contents/MacOS/RIDDLE SURVIVAL" "$WORK/app-arm64" "$WORK/app-x86_64"

echo "▶ アイコンを作成"
swift macos/make-icon.swift "$WORK/icon.png"
ICONSET="$WORK/AppIcon.iconset"
mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s "$WORK/icon.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  sips -z $((s * 2)) $((s * 2)) "$WORK/icon.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/AppIcon.icns"

echo "▶ ゲームの中身を同梱"
cp -R dist "$APP/Contents/Resources/web"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>RIDDLE SURVIVAL</string>
  <key>CFBundleDisplayName</key><string>RIDDLE SURVIVAL</string>
  <key>CFBundleIdentifier</key><string>io.github.hinu10.riddle-survival</string>
  <key>CFBundleExecutable</key><string>RIDDLE SURVIVAL</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$VERSION</string>
  <key>CFBundleDevelopmentRegion</key><string>ja</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.puzzle-games</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSHumanReadableCopyright</key><string>Original fan-made game</string>
</dict>
</plist>
PLIST

# 手元で動かすための仮の署名（配布用の公証はしない）。
codesign --force --deep --sign - "$APP"
rm -rf "$WORK"
echo "✓ 完成: $APP"

if [ "${1:-}" = "--install" ]; then
  mkdir -p "$HOME/Applications"
  DEST="$HOME/Applications/RIDDLE SURVIVAL.app"
  if [ -e "$DEST" ]; then
    [ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$DEST/Contents/Info.plist")" = "io.github.hinu10.riddle-survival" ] || exit 1
    BACKUP=$(mktemp -d "$HOME/.Trash/RIDDLE-SURVIVAL.XXXXXX")
    mv "$DEST" "$BACKUP/"
  fi
  if ! mv "$APP" "$DEST"; then
    if [ -n "${BACKUP:-}" ]; then mv "$BACKUP/RIDDLE SURVIVAL.app" "$DEST"; fi
    exit 1
  fi
  echo "✓ ~/Applications に入れました"
fi
