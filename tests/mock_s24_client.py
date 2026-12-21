#!/usr/bin/env python3
"""Mock Galaxy S24 client for DexBridgeMac's `_dexbridge._tcp` signaling server (TCP 49152).

Examples:
  python3 tests/mock_s24_client.py --mode mirror     # valid connect, expects accepted|busy
  python3 tests/mock_s24_client.py --fuzz            # every malformed packet must be rejected
  python3 tests/mock_s24_client.py --busy            # second concurrent connect must be busy
"""
import argparse
import json
import socket
import sys
import time

TIMEOUT = 8


def send_raw(host: str, port: int, payload: bytes, pause_after_connect: float = 0.0) -> str:
    """Send `payload`, then read one `\\n`-terminated ack line (or report why there wasn't one)."""
    try:
        with socket.create_connection((host, port), timeout=TIMEOUT) as sock:
            if pause_after_connect:
                time.sleep(pause_after_connect)
            if payload:
                sock.sendall(payload)
            sock.settimeout(TIMEOUT)
            data = b""
            while b"\n" not in data and len(data) < 8192:
                chunk = sock.recv(4096)
                if not chunk:
                    break
                data += chunk
            return data.split(b"\n", 1)[0].decode("utf-8", errors="replace").strip() or "<EMPTY>"
    except socket.timeout:
        return "<TIMEOUT>"
    except ConnectionResetError:
        return "<RESET>"
    except OSError as exc:
        return f"<OSERROR {exc}>"


def status_of(resp: str) -> str:
    try:
        obj = json.loads(resp)
    except ValueError:
        return "<invalid-json>"
    if obj.get("version") != 1 or obj.get("type") != "ack":
        return "<bad-ack>"
    return str(obj.get("status"))


def connect_payload(mode: str, ip: str, **overrides) -> bytes:
    req = {
        "version": 1,
        "type": "connect",
        "mode": mode,
        "ip": ip,
        "port": 5555,
        "deviceName": "Mock-S24",
        "preset": "retina",
    }
    req.update(overrides)
    return (json.dumps(req) + "\n").encode("utf-8")


def run_fuzz(host: str, port: int) -> int:
    base = {"version": 1, "type": "connect", "mode": "dex", "ip": "192.168.1.50", "port": 5555}

    def js(**changes) -> bytes:
        return (json.dumps({**base, **changes}) + "\n").encode()

    cases = [
        ("Malformed JSON", b"{bad json\n", 0),
        ("Oversized 10KB", b"A" * 10240 + b"\n", 0),
        ("Oversized JSON", js(deviceName="X" * 6000), 0),
        ("Injection IP", js(ip="127.0.0.1;whoami"), 0),
        ("Injection IP $()", js(ip="$(touch /tmp/pwned)"), 0),
        ("Hostname IP", js(ip="evil.example"), 0),
        ("Public IP", js(ip="8.8.8.8"), 0),
        ("Zoned IPv6", js(ip="fe80::1%en0"), 0),
        ("Invalid Mode", js(mode="shell"), 0),
        ("Version 2", js(version=2), 0),
        ("Wrong Type", js(type="exec"), 0),
        ("Port 22", js(port=22), 0),
        ("Port 70000", js(port=70000), 0),
        ("Port as string", js(port="5555"), 0),
        ("Invalid Preset", js(preset="8k"), 0),
        ("Empty line", b"\n", 0),
        ("Non-UTF8", b"\xff\xfe\xfa\n", 0),
        ("JSON array", b"[1,2,3]\n", 0),
        ("No newline (slow)", b'{"version":1', 0),
    ]

    failures = 0
    for name, body, pause in cases:
        resp = send_raw(host, port, body, pause)
        status = status_of(resp)
        ok = status == "error"
        failures += 0 if ok else 1
        print(f"[FUZZ] {'PASS' if ok else 'FAIL'} {name:18} -> {resp}")

    alive = send_raw(host, port, b"{}\n")
    if status_of(alive) != "error":
        print(f"[FUZZ] FAIL server not responding after fuzz -> {alive}")
        failures += 1
    else:
        print("[FUZZ] PASS server still responsive after fuzz")

    print(f"[FUZZ] {len(cases) + 1 - failures}/{len(cases) + 1} passed")
    return 1 if failures else 0


def run_busy(host: str, port: int, mode: str, phone_ip: str) -> int:
    first = send_raw(host, port, connect_payload(mode, phone_ip))
    second = send_raw(host, port, connect_payload(mode, phone_ip))
    print(f"[BUSY] first  -> {first}")
    print(f"[BUSY] second -> {second}")
    if status_of(first) == "accepted" and status_of(second) == "busy":
        print("[BUSY] PASS")
        return 0
    print("[BUSY] FAIL expected accepted then busy")
    return 1


def main() -> None:
    parser = argparse.ArgumentParser(description="Mock Galaxy S24 client for DexBridgeMac")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=49152)
    parser.add_argument("--mode", choices=["dex", "mirror"], default="dex")
    parser.add_argument("--phone-ip", default="192.168.1.50")
    parser.add_argument("--fuzz", action="store_true", help="Run malformed/injection tests")
    parser.add_argument("--busy", action="store_true", help="Check that a concurrent second connect is rejected as busy")
    args = parser.parse_args()

    if args.fuzz:
        sys.exit(run_fuzz(args.host, args.port))
    if args.busy:
        sys.exit(run_busy(args.host, args.port, args.mode, args.phone_ip))

    resp = send_raw(args.host, args.port, connect_payload(args.mode, args.phone_ip))
    print(f"[CONNECT:{args.mode}] -> {resp}")
    sys.exit(0 if status_of(resp) in ("accepted", "busy") else 1)


if __name__ == "__main__":
    main()
