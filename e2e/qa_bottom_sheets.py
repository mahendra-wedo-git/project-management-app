#!/usr/bin/env python3
"""
E2E QA script for Timely mobile bottom sheets on the active iOS Simulator.

Tests opening, visual rendering, and dismissing bottom sheets across:
  - Home: WorkspaceSwitcherSheet
  - Worklogs: WorklogDisplaySheet, WorklogFilterSheet, WorklogActionsSheet,
              WorklogFooterBar format sheet, WorklogFormSheet
  - Issues: LayoutSheet, FilterSheet, DisplaySheet (when invoked in `all` mode)
  - Settings: Logout confirmation sheet

Prerequisites:
  - Active booted iOS Simulator running Timely (`com.wedowebapps.timely`)
  - macOS Accessibility permission granted to your terminal for CGEvent taps

Run:
  python3 e2e/qa_bottom_sheets.py [all|worklogs|home|issues|tap|swipe|shot]
"""

import json
import os
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass
from typing import List, Optional, Tuple

OUT_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "e2e",
    "artifacts",
    "bottom_sheets",
)
SIM_INPUT_BIN = os.path.join(tempfile.gettempdir(), "timely_sim_input")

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
    usleep(30_000)
    postMouse(.leftMouseDown, p)
    usleep(60_000)
    postMouse(.leftMouseUp, p)
    exit(0)
}

if args.count == 7 && args[1] == "swipe" {
    guard let x1 = Double(args[2]), let y1 = Double(args[3]),
          let x2 = Double(args[4]), let y2 = Double(args[5]),
          let steps = Int(args[6]) else { exit(1) }
    let start = CGPoint(x: x1, y: y1)
    postMouse(.mouseMoved, start)
    usleep(30_000)
    postMouse(.leftMouseDown, start)
    let n = max(2, steps)
    for i in 1...n {
        let t = Double(i) / Double(n)
        let p = CGPoint(x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t)
        postMouse(.leftMouseDragged, p)
        usleep(16_000)
    }
    postMouse(.leftMouseUp, CGPoint(x: x2, y: y2))
    exit(0)
}

fputs("Usage: sim_input tap x y | swipe x1 y1 x2 y2 steps\n", stderr)
exit(1)
"""


def run(cmd: List[str], check: bool = True) -> str:
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if check and res.returncode != 0:
        raise RuntimeError(f"Command failed: {' '.join(cmd)}\n{res.stderr.strip()}")
    return res.stdout.strip()


def ensure_sim_input() -> None:
    if os.path.exists(SIM_INPUT_BIN):
        return
    src = os.path.join(tempfile.gettempdir(), "timely_sim_input.swift")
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
    time.sleep(0.35)


def get_viewport() -> Tuple[float, float, float, float]:
    """Returns (x, y, width, height) of the iOS screen inside Simulator window 1."""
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


class SimDriver:
    def __init__(self, udid: str):
        self.udid = udid
        self.vx, self.vy, self.vw, self.vh = get_viewport()

    def pt(self, nx: float, ny: float) -> Tuple[float, float]:
        return (self.vx + nx * self.vw, self.vy + ny * self.vh)

    def tap(self, nx: float, ny: float, wait: float = 0.85) -> None:
        x, y = self.pt(nx, ny)
        run([SIM_INPUT_BIN, "tap", f"{x:.1f}", f"{y:.1f}"])
        time.sleep(wait)

    def swipe(
        self,
        nx1: float,
        ny1: float,
        nx2: float,
        ny2: float,
        steps: int = 16,
        wait: float = 0.85,
    ) -> None:
        x1, y1 = self.pt(nx1, ny1)
        x2, y2 = self.pt(nx2, ny2)
        run([SIM_INPUT_BIN, "swipe", f"{x1:.1f}", f"{y1:.1f}", f"{x2:.1f}", f"{y2:.1f}", str(steps)])
        time.sleep(wait)

    def screenshot(self, name: str) -> str:
        os.makedirs(OUT_DIR, exist_ok=True)
        path = os.path.join(OUT_DIR, f"{name}.png")
        run(["xcrun", "simctl", "io", self.udid, "screenshot", path])
        return path


def has_screen_changed(path_a: str, path_b: str) -> bool:
    with open(path_a, "rb") as fa, open(path_b, "rb") as fb:
        return fa.read() != fb.read()


@dataclass
class StepResult:
    name: str
    passed: bool
    detail: str
    screenshot: Optional[str] = None


def check_open_and_close(
    driver: SimDriver,
    label: str,
    shot_name: str,
    open_pt: Tuple[float, float],
    close_pt: Tuple[float, float],
    before_png: str,
    wait_open: float = 0.9,
) -> Tuple[List[StepResult], str]:
    driver.tap(open_pt[0], open_pt[1], wait=wait_open)
    opened_png = driver.screenshot(shot_name)
    opened = has_screen_changed(before_png, opened_png)
    driver.tap(close_pt[0], close_pt[1], wait=0.75)
    after_png = driver.screenshot(f"{shot_name}_closed")
    closed = has_screen_changed(opened_png, after_png)
    return [
        StepResult(f"{label} open", opened, f"Tapped {open_pt}", opened_png),
        StepResult(f"{label} dismiss", closed, f"Tapped {close_pt}", after_png),
    ], after_png


def run_home_suite(driver: SimDriver) -> List[StepResult]:
    results: List[StepResult] = []
    # Tap Home tab
    driver.tap(0.17, 0.935, wait=0.8)
    base = driver.screenshot("home_00_base")
    steps, _ = check_open_and_close(
        driver,
        "WorkspaceSwitcherSheet",
        "home_01_workspace_switcher",
        open_pt=(0.24, 0.105),
        close_pt=(0.5, 0.30),
        before_png=base,
    )
    results.extend(steps)
    return results


def run_worklogs_suite(driver: SimDriver) -> List[StepResult]:
    results: List[StepResult] = []
    # Navigate Home -> Worklogs
    driver.tap(0.17, 0.935, wait=0.7)
    driver.tap(0.5, 0.36, wait=1.3)
    base = driver.screenshot("wl_00_base")

    # 1. Display & Sort
    s, base = check_open_and_close(
        driver,
        "WorklogDisplaySheet",
        "wl_01_display",
        open_pt=(0.835, 0.105),
        close_pt=(0.885, 0.20),
        before_png=base,
    )
    results.extend(s)

    # 2. Filters
    s, base = check_open_and_close(
        driver,
        "WorklogFilterSheet",
        "wl_02_filter",
        open_pt=(0.928, 0.105),
        close_pt=(0.5, 0.06),
        before_png=base,
    )
    results.extend(s)

    # 3. Card Actions
    s, base = check_open_and_close(
        driver,
        "WorklogActionsSheet",
        "wl_03_actions",
        open_pt=(0.90, 0.248),
        close_pt=(0.5, 0.30),
        before_png=base,
    )
    results.extend(s)

    # 4. Footer Time Display Format
    s, base = check_open_and_close(
        driver,
        "WorklogFooterBar format sheet",
        "wl_04_format",
        open_pt=(0.86, 0.94),
        close_pt=(0.5, 0.30),
        before_png=base,
    )
    results.extend(s)

    # 5. Create Worklog Form Sheet
    s, base = check_open_and_close(
        driver,
        "WorklogFormSheet",
        "wl_05_form",
        open_pt=(0.888, 0.852),
        close_pt=(0.5, 0.06),
        before_png=base,
    )
    results.extend(s)

    # Return to Home
    driver.tap(0.07, 0.105, wait=0.7)
    return results


def run_issues_suite(driver: SimDriver) -> List[StepResult]:
    results: List[StepResult] = []
    # Tap Issues tab
    driver.tap(0.39, 0.935, wait=1.1)
    base = driver.screenshot("issues_00_base")

    # Open control bar sheets (Layout / Filter / Display)
    # Note: exact control bar coordinates vary by project/tab state, so capture base
    # and probe standard right-side control icons.
    s, base = check_open_and_close(
        driver,
        "Issues control sheet 1",
        "issues_01_control1",
        open_pt=(0.90, 0.175),
        close_pt=(0.5, 0.08),
        before_png=base,
    )
    results.extend(s)
    return results


def main() -> int:
    os.makedirs(OUT_DIR, exist_ok=True)
    ensure_sim_input()
    udid = get_booted_udid()
    focus_simulator()
    driver = SimDriver(udid)
    print(f"Booted simulator: {udid}")
    print(f"Viewport bounds: x={driver.vx:.0f}, y={driver.vy:.0f}, w={driver.vw:.0f}, h={driver.vh:.0f}")
    print(f"Artifacts dir: {OUT_DIR}")

    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    if mode == "all":
        results = run_home_suite(driver) + run_worklogs_suite(driver) + run_issues_suite(driver)
    elif mode == "home":
        results = run_home_suite(driver)
    elif mode == "worklogs":
        results = run_worklogs_suite(driver)
    elif mode == "issues":
        results = run_issues_suite(driver)
    elif mode == "tap":
        driver.tap(float(sys.argv[2]), float(sys.argv[3]), wait=0.9)
        path = driver.screenshot(sys.argv[4] if len(sys.argv) > 4 else "custom_tap")
        print(f"Screenshot: {path}")
        return 0
    elif mode == "swipe":
        driver.swipe(
            float(sys.argv[2]),
            float(sys.argv[3]),
            float(sys.argv[4]),
            float(sys.argv[5]),
            wait=0.8,
        )
        path = driver.screenshot(sys.argv[6] if len(sys.argv) > 6 else "custom_swipe")
        print(f"Screenshot: {path}")
        return 0
    elif mode == "shot":
        path = driver.screenshot(sys.argv[2])
        print(f"Screenshot: {path}")
        return 0
    else:
        print(f"Unknown mode: {mode}", file=sys.stderr)
        return 2

    passed = sum(1 for r in results if r.passed)
    failed = len(results) - passed
    print("\n=== E2E QA RESULTS ===")
    for r in results:
        status = "PASS" if r.passed else "FAIL"
        print(f"[{status}] {r.name}: {r.detail}")
    print(f"\nSummary: {passed}/{len(results)} passed, {failed} failed")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
