#!/usr/bin/env bash
# Hardware-free session lifecycle test: runs the real DexBridgeMac binary against stub adb/scrcpy
# (tests/fakes) and checks protocol rejection, accept → busy, scrcpy argv, and orphan-free teardown.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

BIN="DexBridgeMac/build/DexBridge.app/Contents/MacOS/DexBridgeMac"
if [[ ! -x "$BIN" ]]; then
  echo "FAIL: $BIN not found. Run DexBridgeMac/scripts/bundle_app.sh first." >&2
  exit 1
fi
if nc -z 127.0.0.1 49152 2>/dev/null; then
  echo "FAIL: port 49152 is already in use (quit DexBridge before running this test)" >&2
  exit 1
fi

FAKE_LOG="$(mktemp -t dexbridge_fake)"
APP_LOG="$(mktemp -t dexbridge_app)"
chmod +x tests/fakes/adb tests/fakes/scrcpy
DEXBRIDGE_TOOL_DIR="$ROOT/tests/fakes" DEXBRIDGE_FAKE_LOG="$FAKE_LOG" "$BIN" >"$APP_LOG" 2>&1 &
APP_PID=$!
cleanup() {
  kill "$APP_PID" 2>/dev/null || true
  pkill -f "tests/fakes/scrcpy -s" 2>/dev/null || true
  rm -f "$FAKE_LOG" "$APP_LOG"
}
trap cleanup EXIT

fail() { echo "FAIL: $*"; echo "--- stub log ---"; cat "$FAKE_LOG"; exit 1; }

echo "[1/5] Waiting for listener on :49152..."
for _ in $(seq 1 50); do
  nc -z 127.0.0.1 49152 2>/dev/null && break
  sleep 0.2
done
nc -z 127.0.0.1 49152 2>/dev/null || fail "listener never came up"
echo "PASS: listener up"

echo "[2/5] Protocol fuzz..."
python3 tests/mock_s24_client.py --fuzz || fail "fuzz cases were not all rejected"

echo "[3/5] Accept then busy (DeX, retina preset)..."
python3 tests/mock_s24_client.py --busy --mode dex --phone-ip 192.168.1.50 || fail "busy check"

echo "[4/5] Verifying scrcpy argv..."
for _ in $(seq 1 25); do
  grep -q "^scrcpy " "$FAKE_LOG" && break
  sleep 0.2
done
ARGS="$(grep '^scrcpy ' "$FAKE_LOG" | tail -n 1)" || fail "scrcpy was never launched"
echo "  $ARGS"
for expected in "-s 192.168.1.50:5555" "--stay-awake" "--keep-active" "--no-vd-destroy-content" \
                "--vd-name=DexBridge" "--video-codec=h265" "-b16M" "--shortcut-mod=lsuper,rsuper" \
                "--new-display=2560x1440/213"; do
  [[ "$ARGS" == *"$expected"* ]] || fail "missing $expected"
done
[[ "$ARGS" != *"--turn-screen-off"* ]] || fail "--turn-screen-off must never be passed"
grep -q "^adb connect 192.168.1.50:5555" "$FAKE_LOG" || fail "adb connect not called"
pgrep -f "tests/fakes/scrcpy -s" >/dev/null || fail "scrcpy session not running"
echo "PASS: argv matches the DeX retina spec"

echo "[5/5] SIGTERM teardown..."
kill -TERM "$APP_PID"
for _ in $(seq 1 30); do
  kill -0 "$APP_PID" 2>/dev/null || break
  sleep 0.2
done
kill -0 "$APP_PID" 2>/dev/null && fail "app did not exit on SIGTERM"
sleep 0.3
pgrep -f "tests/fakes/scrcpy -s" >/dev/null && fail "orphaned scrcpy process"
echo "PASS: app exited and no scrcpy orphan remains"

echo "=== Lifecycle test passed ==="
