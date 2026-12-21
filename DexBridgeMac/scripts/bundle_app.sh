#!/usr/bin/env bash
# Builds DexBridgeMac with SwiftPM and wraps it in DexBridge.app so macOS applies
# Info.plist (LSUIElement, NSBonjourServices, NSLocalNetworkUsageDescription).
#
# Usage: scripts/bundle_app.sh [--debug] [--open]
set -euo pipefail

PACKAGE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CONFIG="release"
OPEN_AFTER=0

for arg in "$@"; do
  case "$arg" in
    --debug) CONFIG="debug" ;;
    --open) OPEN_AFTER=1 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

cd "$PACKAGE_DIR"

# Command Line Tools (without Xcode) don't ship the SwiftUIMacros compiler plugin that macOS 27+
# SDKs need for `@State`. Fall back to the newest installed SDK that predates the macro.
DEV_DIR="$(xcode-select -p 2>/dev/null || true)"
if [[ -z "${SDKROOT:-}" && "$DEV_DIR" == *CommandLineTools* ]] \
   && ! ls "$DEV_DIR"/usr/lib/swift/host/plugins/*SwiftUIMacros* >/dev/null 2>&1; then
  FALLBACK_SDK="$(ls -d "$DEV_DIR"/SDKs/MacOSX[0-9]*.sdk 2>/dev/null \
    | awk -F'MacOSX' '{ split($2, v, "."); if (v[1] + 0 <= 26) print }' | sort -V | tail -n 1)"
  if [[ -n "$FALLBACK_SDK" ]]; then
    export SDKROOT="$FALLBACK_SDK"
    echo "==> Command Line Tools lack SwiftUIMacros; building against $(basename "$SDKROOT")"
  fi
fi

SWIFT_FLAGS=(-c "$CONFIG" --arch arm64)
# SwiftPM's own sandbox-exec fails when this script already runs inside a sandbox (CI, agents).
if [[ "${DEXBRIDGE_DISABLE_SPM_SANDBOX:-0}" == "1" ]]; then
  SWIFT_FLAGS+=(--disable-sandbox)
fi

echo "==> swift build ${SWIFT_FLAGS[*]}"
swift build "${SWIFT_FLAGS[@]}"
BIN_DIR="$(swift build "${SWIFT_FLAGS[@]}" --show-bin-path)"

APP_DIR="$PACKAGE_DIR/build/DexBridge.app"
echo "==> Assembling $APP_DIR"
rm -rf "$APP_DIR"
mkdir -p "$APP_DIR/Contents/MacOS" "$APP_DIR/Contents/Resources"
cp "$BIN_DIR/DexBridgeMac" "$APP_DIR/Contents/MacOS/DexBridgeMac"
cp "$PACKAGE_DIR/Info.plist" "$APP_DIR/Contents/Info.plist"
printf 'APPL????' > "$APP_DIR/Contents/PkgInfo"

plutil -lint "$APP_DIR/Contents/Info.plist" >/dev/null
for key in LSUIElement NSBonjourServices NSLocalNetworkUsageDescription; do
  /usr/libexec/PlistBuddy -c "Print :$key" "$APP_DIR/Contents/Info.plist" >/dev/null \
    || { echo "FAIL: Info.plist is missing $key" >&2; exit 1; }
done

# Ad-hoc signature: no App Sandbox (adb/scrcpy must be spawnable), no entitlements.
codesign --force --sign - --timestamp=none "$APP_DIR"
codesign --verify --strict "$APP_DIR"

echo "==> Built $APP_DIR"
if [[ "$OPEN_AFTER" == "1" ]]; then
  open "$APP_DIR"
fi
