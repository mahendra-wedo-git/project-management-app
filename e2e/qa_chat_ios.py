#!/usr/bin/env python3
"""
Reusable iOS Simulator interaction helper for Timely Chat Module E2E QA.

Usage:
  python3 e2e/qa_chat_ios.py viewport
  python3 e2e/qa_chat_ios.py shot <name>
  python3 e2e/qa_chat_ios.py tap <nx> <ny> [wait]
  python3 e2e/qa_chat_ios.py longpress <nx> <ny> [hold_ms] [wait]
  python3 e2e/qa_chat_ios.py swipe <nx1> <ny1> <nx2> <ny2> [steps] [wait]
  python3 e2e/qa_chat_ios.py type "<text>" [wait]
  python3 e2e/qa_chat_ios.py paste "<text>" [wait]
  python3 e2e/qa_chat_ios.py key <return|escape|backspace|home> [wait]
  python3 e2e/qa_chat_ios.py bg [seconds]
  python3 e2e/qa_chat_ios.py fg [bundle_id]
"""

import json
import os
import subprocess
import sys
import tempfile
import time
from typing import List, Tuple

OUT_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "e2e",
    "artifacts",
    "chat_qa",
)
SIM_INPUT_BIN = os.path.join(tempfile.gettempdir(), "timely_chat_sim_input")

SWIFT_INPUT_SRC = r"""
import CoreGraphics
import Foundation

let args = CommandLine.arguments
func postMouse(_ type: CGEventType, _ point: CGPoint) {
    if let ev = CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: point, mouseButton: .left) {
        ev.post(tap: .cghidEventTap)
    }
}

if args.count == 4 && args[1] == "tap" {
    guard let x = Double(args[2]), let y = Double(args[3]) else { exit(1) }
    let p = CGPoint(x: x, y: y)
    postMouse(.mouseMoved, p)
    usleep(40_000)
    postMouse(.leftMouseDown, p)
    usleep(70_000)
    postMouse(.leftMouseUp, p)
    exit(0)
}

if args.count == 5 && args[1] == "longpress" {
    guard let x = Double(args[2]), let y = Double(args[3]), let holdMs = UInt32(args[4]) else { exit(1) }
    let p = CGPoint(x: x, y: y)
    postMouse(.mouseMoved, p)
    usleep(40_000)
    postMouse(.leftMouseDown, p)
    usleep(holdMs * 1000)
    postMouse(.leftMouseUp, p)
    exit(0)
}

if args.count == 7 && args[1] == "swipe" {
    guard let x1 = Double(args[2]), let y1 = Double(args[3]),
          let x2 = Double(args[4]), let y2 = Double(args[5]),
          let steps = Int(args[6]) else { exit(1) }
    let start = CGPoint(x: x1, y: y1)
    postMouse(.mouseMoved, start)
    usleep(40_000)
    postMouse(.leftMouseDown, start)
    usleep(40_000)
    let n = max(2, steps)
    for i in 1...n {
        let t = Double(i) / Double(n)
        let p = CGPoint(x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t)
        postMouse(.leftMouseDragged, p)
        usleep(18_000)
    }
    usleep(40_000)
    postMouse(.leftMouseUp, CGPoint(x: x2, y: y2))
    exit(0)
}

fputs("Usage: sim_input tap x y | longpress x y ms | swipe x1 y1 x2 y2 steps\n", stderr)
exit(1)
"""


def run(cmd: List[str], check: bool = True, input_text: str = None) -> str:
    res = subprocess.run(
        cmd,
        input=input_text,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    if check and res.returncode != 0:
        raise RuntimeError(f"Command failed: {' '.join(cmd)}\n{res.stderr.strip()}")
    return res.stdout.strip()


def ensure_sim_input() -> None:
    if os.path.exists(SIM_INPUT_BIN):
        return
    src = os.path.join(tempfile.gettempdir(), "timely_chat_sim_input.swift")
    with open(src, "w", encoding="utf-8") as f:
        f.write(SWIFT_INPUT_SRC)
    run(["swiftc", "-O", src, "-o", SIM_INPUT_BIN])


def get_booted_udid() -> str:
    out = run(["xcrun", "simctl", "list", "devices", "booted", "-j"])
    data = json.loads(out)
    for runtime_devices in data.get("devices", {}).values():
        for dev in runtime_devices:
            if dev.get("state") == "Booted":
                return dev["udid"]
    raise RuntimeError("No booted iOS Simulator found.")


def focus_simulator() -> None:
    run(["osascript", "-e", 'tell application "Simulator" to activate'])
    time.sleep(0.25)


def get_viewport() -> Tuple[float, float, float, float]:
    script = '''
tell application "System Events"
  tell process "Simulator"
    set elems to every UI element of window 1
    set bestArea to 0
    set bestRect to {0, 0, 0, 0}
    repeat with e in elems
      try
        set s to size of e
        set p to position of e
        set w to item 1 of s
        set h to item 2 of s
        set area to w * h
        if w > 200 and h > 400 and area > bestArea then
          set bestArea to area
          set bestRect to {item 1 of p, item 2 of p, w, h}
        end if
      end try
    end repeat
    return bestRect
  end tell
end tell
'''
    out = run(["osascript", "-e", script])
    parts = [float(x.strip()) for x in out.split(",")]
    if len(parts) != 4 or parts[2] <= 0 or parts[3] <= 0:
        raise RuntimeError(f"Could not detect Simulator viewport bounds: {out!r}")
    return parts[0], parts[1], parts[2], parts[3]


def pt(nx: float, ny: float) -> Tuple[float, float]:
    vx, vy, vw, vh = get_viewport()
    return (vx + nx * vw, vy + ny * vh)


def screenshot(udid: str, name: str) -> str:
    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, f"{name}.png")
    run(["xcrun", "simctl", "io", udid, "screenshot", path])
    return path


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)

    cmd = sys.argv[1]
    udid = get_booted_udid()

    if cmd == "viewport":
        focus_simulator()
        print(get_viewport())
        return

    if cmd == "shot":
        name = sys.argv[2]
        path = screenshot(udid, name)
        print(path)
        return

    if cmd == "tap":
        ensure_sim_input()
        focus_simulator()
        nx, ny = float(sys.argv[2]), float(sys.argv[3])
        wait = float(sys.argv[4]) if len(sys.argv) > 4 else 0.7
        x, y = pt(nx, ny)
        run([SIM_INPUT_BIN, "tap", f"{x:.1f}", f"{y:.1f}"])
        time.sleep(wait)
        print(f"Tapped ({nx}, {ny}) -> ({x:.1f}, {y:.1f})")
        return

    if cmd == "longpress":
        ensure_sim_input()
        focus_simulator()
        nx, ny = float(sys.argv[2]), float(sys.argv[3])
        hold_ms = int(sys.argv[4]) if len(sys.argv) > 4 else 550
        wait = float(sys.argv[5]) if len(sys.argv) > 5 else 0.8
        x, y = pt(nx, ny)
        run([SIM_INPUT_BIN, "longpress", f"{x:.1f}", f"{y:.1f}", str(hold_ms)])
        time.sleep(wait)
        print(f"Long-pressed ({nx}, {ny}) for {hold_ms}ms")
        return

    if cmd == "swipe":
        ensure_sim_input()
        focus_simulator()
        nx1, ny1, nx2, ny2 = map(float, sys.argv[2:6])
        steps = int(sys.argv[6]) if len(sys.argv) > 6 else 16
        wait = float(sys.argv[7]) if len(sys.argv) > 7 else 0.7
        x1, y1 = pt(nx1, ny1)
        x2, y2 = pt(nx2, ny2)
        run([SIM_INPUT_BIN, "swipe", f"{x1:.1f}", f"{y1:.1f}", f"{x2:.1f}", f"{y2:.1f}", str(steps)])
        time.sleep(wait)
        print(f"Swiped ({nx1},{ny1}) -> ({nx2},{ny2})")
        return

    if cmd == "type":
        focus_simulator()
        text = sys.argv[2]
        wait = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
        escaped = text.replace("\\", "\\\\").replace('"', '\\"')
        run(["osascript", "-e", f'tell application "System Events" to keystroke "{escaped}"'])
        time.sleep(wait)
        print(f"Typed {text!r}")
        return

    if cmd == "paste":
        focus_simulator()
        text = sys.argv[2]
        wait = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
        run(["xcrun", "simctl", "pbcopy", udid], input_text=text)
        time.sleep(0.15)
        run(["osascript", "-e", 'tell application "System Events" to keystroke "v" using {command down}'])
        time.sleep(wait)
        print(f"Pasted {text!r}")
        return

    if cmd == "key":
        focus_simulator()
        key = sys.argv[2]
        wait = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
        if key == "return":
            run(["osascript", "-e", 'tell application "System Events" to key code 36'])
        elif key == "escape":
            run(["osascript", "-e", 'tell application "System Events" to key code 53'])
        elif key == "backspace":
            run(["osascript", "-e", 'tell application "System Events" to key code 51'])
        elif key == "home":
            run(["osascript", "-e", 'tell application "System Events" to keystroke "h" using {command down, shift down}'])
        elif key == "selectall_delete":
            run(["osascript", "-e", 'tell application "System Events" to keystroke "a" using {command down}'])
            time.sleep(0.1)
            run(["osascript", "-e", 'tell application "System Events" to key code 51'])
        else:
            raise RuntimeError(f"Unknown key: {key}")
        time.sleep(wait)
        print(f"Pressed {key}")
        return

    if cmd == "bg":
        secs = float(sys.argv[2]) if len(sys.argv) > 2 else 2.0
        focus_simulator()
        run(["osascript", "-e", 'tell application "System Events" to keystroke "h" using {command down, shift down}'])
        time.sleep(secs)
        print(f"Backgrounded for {secs}s")
        return

    if cmd == "fg":
        bundle = sys.argv[2] if len(sys.argv) > 2 else "com.wedowebapps.timely"
        run(["xcrun", "simctl", "launch", udid, bundle])
        time.sleep(1.5)
        print(f"Launched {bundle}")
        return

    raise RuntimeError(f"Unknown command: {cmd}")


if __name__ == "__main__":
    main()
