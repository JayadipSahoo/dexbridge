#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "=== DexBridge Automated Smoke Test ==="

# 1. Binary checks
echo "[1/6] Checking adb & scrcpy..."
command -v adb >/dev/null || { echo "FAIL: adb not found"; exit 1; }
command -v scrcpy >/dev/null || { echo "FAIL: scrcpy not found (brew install scrcpy)"; exit 1; }
adb version | head -n 1
SCRCPY_VERSION="$(scrcpy --version 2>/dev/null | head -n 1 | sed -nE 's/^scrcpy v?([0-9]+(\.[0-9]+)*).*/\1/p')"
echo "scrcpy ${SCRCPY_VERSION:-unknown}"
if [[ -n "$SCRCPY_VERSION" && "${SCRCPY_VERSION%%.*}" -lt 5 ]]; then
  echo "WARN: scrcpy < 5.0; DeX virtual-display presets will be degraded (brew upgrade scrcpy)"
fi

# 2. Bundle Info.plist (T01)
echo "[2/6] Checking DexBridge.app Info.plist..."
PLIST="DexBridgeMac/build/DexBridge.app/Contents/Info.plist"
if [[ -f "$PLIST" ]]; then
  for key in LSUIElement NSBonjourServices NSLocalNetworkUsageDescription; do
    /usr/libexec/PlistBuddy -c "Print :$key" "$PLIST" >/dev/null 2>&1 \
      || { echo "FAIL: $key missing from $PLIST"; exit 1; }
  done
  echo "PASS: LSUIElement, NSBonjourServices, NSLocalNetworkUsageDescription present"
else
  echo "SKIP: $PLIST not built (run DexBridgeMac/scripts/bundle_app.sh)"
fi

# 3. Bonjour advertising check (3s timeout)
echo "[3/6] Checking Bonjour service _dexbridge._tcp..."
if command -v dns-sd >/dev/null; then
  perl -e 'alarm 3; exec @ARGV' dns-sd -B _dexbridge._tcp local. 2>&1 | grep -q "_dexbridge._tcp.  " \
    && echo "PASS: Bonjour advertisement detected" \
    || echo "WARN: No active _dexbridge._tcp advertiser (is DexBridge.app running?)"
fi

# 4. Fuzz resilience check (if Mac app is running on 49152)
echo "[4/6] Running protocol fuzz check against localhost:49152..."
if nc -z 127.0.0.1 49152 2>/dev/null; then
  if python3 tests/mock_s24_client.py --fuzz; then
    echo "PASS: Server rejected every fuzz input and stayed up"
  else
    echo "FAIL: Fuzz input accepted or server stopped responding"
    exit 1
  fi
else
  echo "SKIP: Port 49152 not open"
fi

# 5. File transfer SHA-256 verification (if a device is connected)
echo "[5/6] Checking ADB file push checksum..."
if adb get-state >/dev/null 2>&1; then
  TMP_FILE="/tmp/dexbridge_test_$$.bin"
  head -c 1048576 /dev/urandom > "$TMP_FILE"
  LOCAL_HASH=$(shasum -a 256 "$TMP_FILE" | awk '{print $1}')
  REMOTE_NAME="$(basename "$TMP_FILE")"
  adb push "$TMP_FILE" "/sdcard/Download/$REMOTE_NAME" >/dev/null
  REMOTE_HASH=$(adb shell sha256sum "/sdcard/Download/$REMOTE_NAME" | awk '{print $1}')
  adb shell rm "/sdcard/Download/$REMOTE_NAME"
  rm -f "$TMP_FILE"
  if [[ "$LOCAL_HASH" == "$REMOTE_HASH" ]]; then
    echo "PASS: SHA-256 matched ($LOCAL_HASH)"
  else
    echo "FAIL: SHA-256 mismatch (local=$LOCAL_HASH remote=$REMOTE_HASH)"
    exit 1
  fi
else
  echo "SKIP: No active ADB device connected (exactly one device must be attached)"
fi

# 6. Zero-telemetry static audit
echo "[6/6] Scanning for unexpected external URLs or telemetry SDKs..."
# The Android XML namespace URI is an identifier, not a network endpoint.
MATCHES="$(grep -rniE "https?://|firebase|crashlytics|mixpanel|amplitude|sentry|segment\.io|URLSession|OkHttp|Retrofit" \
  DexBridgeMac/Sources DexBridgeAndroid/app/src DexBridgeAndroid/app/build.gradle.kts 2>/dev/null \
  | grep -v "http://schemas.android.com/" || true)"
if [[ -n "$MATCHES" ]]; then
  echo "$MATCHES"
  echo "WARN: Review matches above for non-local URLs"
else
  echo "PASS: Zero external URLs or telemetry SDKs found"
fi

echo "=== Smoke Test Complete ==="
