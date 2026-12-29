#!/usr/bin/env python3
"""
Bottom Tab Bar E2E QA Script for timely-mobile on iOS Simulator (zero external deps).

Verifies bottom tab navigation bar visual integrity and rapid-switch behavior on the
active booted iOS Simulator using AppleScript (System Events viewport clicks),
`xcrun simctl io booted screenshot`, and pure-stdlib PNG RGBA pixel assertions.

Test Suite:
  T1  Tab bar geometry & baseline Home selected state (pill, blue label, no ghost halos)
  T2  Slow navigation through all 4 tabs (Home -> Issues -> Chat -> Settings -> Home)
  T3  Rapid Issues <-> Chat switching (12 cycles, 80-150ms interval) + settle on Chat
      -> Asserts Issues has NO stuck circular halo & matches unselected capsule bg
  T4  Rapid Issues <-> Chat switching (12 cycles, 80-150ms interval) + settle on Issues
      -> Asserts Issues active pill, label color, and no ghost halo on Chat
  T5  Cross-tab persistence check after rapid switching (Issues -> Chat -> Home)
      -> Asserts Issues halo stays absent even after navigating to Home
  T6  Rapid Home <-> Issues & Chat <-> Settings switching (8 cycles each)
      -> Asserts zero stuck halos on any unselected tab
  T7  Repeated same-tab tap (Issues x4 rapid taps) then switch to Chat
      -> Asserts re-triggered activation animation cleanly resets on blur
  T8  Horizontal pan/swipe gesture across tab bar (Issues -> Chat -> Home)
      -> Asserts no stuck halos and active indicator tracks selected tab

Usage:
  python3 scripts/qa-bottom-tabs-emulator.py
  OUT_DIR=/tmp/my-qa python3 scripts/qa-bottom-tabs-emulator.py
"""

import os
import re
import struct
import subprocess
import sys
import time
import zlib
from typing import Dict, List, Optional, Tuple

OUT_DIR = os.environ.get("OUT_DIR", "/tmp/bottom-tabs-qa-results")
os.makedirs(OUT_DIR, exist_ok=True)

# Tab definitions in visual left-to-right order.
# Horizontal fractions are calibrated for the floating capsule tab bar on iPhone (paddingH=16, paddingH_inner=6).
TAB_NAMES = ["Home", "Issues", "Chat", "Settings"]
TAB_X_FRAC = {
    "Home": 0.170,
    "Issues": 0.388,
    "Chat": 0.609,
    "Settings": 0.829,
}
TAB_Y_FRAC = 0.928

RESULTS: List[Tuple[str, str, str, str]] = []  # (id, name, status, detail)


def run(cmd: List[str], timeout: int = 20) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)


def get_booted_udid() -> str:
    res = run(["xcrun", "simctl", "list", "devices", "booted"])
    if res.returncode != 0:
        raise RuntimeError(f"simctl failed: {res.stderr.strip()}")
    m = re.search(r"\(([0-9A-F-]{36})\)\s+\(Booted\)", res.stdout)
    if not m:
        raise RuntimeError("No booted iOS Simulator found.")
    return m.group(1)


def get_simulator_viewport() -> Tuple[int, int, int, int]:
    """Return (gx, gy, gw, gh) of the iOS screen viewport inside Simulator window 1."""
    script = """
    tell application "Simulator" to activate
    delay 0.15
    tell application "System Events"
      tell process "Simulator"
        set grp to group 1 of window 1
        set {gx, gy} to position of grp
        set {gw, gh} to size of grp
        return (gx as string) & "," & (gy as string) & "," & (gw as string) & "," & (gh as string)
      end tell
    end tell
    """
    res = run(["osascript", "-e", script])
    if res.returncode != 0:
        raise RuntimeError(f"AppleScript viewport lookup failed: {res.stderr.strip()}")
    parts = [int(p.strip()) for p in res.stdout.strip().split(",")]
    if len(parts) != 4:
        raise RuntimeError(f"Unexpected viewport output: {res.stdout!r}")
    return parts[0], parts[1], parts[2], parts[3]


SIM_INPUT_BIN = "/tmp/timely_sim_input"

SWIFT_INPUT_SOURCE = r"""
import CoreGraphics
import Foundation

let args = CommandLine.arguments
guard args.count >= 2 else {
    fputs("usage: sim_input tap x y | seq delayMs x1 y1 ... | drag x1 y1 x2 y2 steps stepMs\n", stderr)
    exit(2)
}

func click(_ p: CGPoint) {
    if let down = CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: p, mouseButton: .left) {
        down.post(tap: .cghidEventTap)
    }
    usleep(25000)
    if let up = CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: p, mouseButton: .left) {
        up.post(tap: .cghidEventTap)
    }
}

let mode = args[1]
if mode == "tap" {
    guard args.count == 4, let x = Double(args[2]), let y = Double(args[3]) else { exit(2) }
    click(CGPoint(x: x, y: y))
} else if mode == "seq" {
    guard args.count >= 5, (args.count - 3) % 2 == 0, let delayMs = Double(args[2]) else { exit(2) }
    let delayUs = useconds_t(max(0.0, delayMs) * 1000.0)
    let pairs = (args.count - 3) / 2
    for i in 0..<pairs {
        guard let x = Double(args[3 + i * 2]), let y = Double(args[4 + i * 2]) else { exit(2) }
        click(CGPoint(x: x, y: y))
        if i < pairs - 1 && delayUs > 0 {
            usleep(delayUs)
        }
    }
} else if mode == "drag" {
    guard args.count == 8,
          let x1 = Double(args[2]), let y1 = Double(args[3]),
          let x2 = Double(args[4]), let y2 = Double(args[5]),
          let steps = Int(args[6]), let stepMs = Double(args[7]), steps >= 1 else { exit(2) }
    let start = CGPoint(x: x1, y: y1)
    let end = CGPoint(x: x2, y: y2)
    let stepUs = useconds_t(max(0.0, stepMs) * 1000.0)
    if let down = CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: start, mouseButton: .left) {
        down.post(tap: .cghidEventTap)
    }
    usleep(35000)
    for i in 1...steps {
        let t = Double(i) / Double(steps)
        let p = CGPoint(x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t)
        if let drag = CGEvent(mouseEventSource: nil, mouseType: .leftMouseDragged, mouseCursorPosition: p, mouseButton: .left) {
            drag.post(tap: .cghidEventTap)
        }
        if stepUs > 0 { usleep(stepUs) }
    }
    usleep(25000)
    if let up = CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: end, mouseButton: .left) {
        up.post(tap: .cghidEventTap)
    }
} else {
    exit(2)
}
"""


def ensure_sim_input() -> str:
    if os.path.isfile(SIM_INPUT_BIN) and os.access(SIM_INPUT_BIN, os.X_OK):
        return SIM_INPUT_BIN
    src = f"{SIM_INPUT_BIN}.swift"
    with open(src, "w", encoding="utf-8") as f:
        f.write(SWIFT_INPUT_SOURCE)
    res = run(["swiftc", "-O", src, "-o", SIM_INPUT_BIN], timeout=60)
    if res.returncode != 0:
        raise RuntimeError(f"Failed to compile sim input helper: {res.stderr.strip()}")
    return SIM_INPUT_BIN


def activate_simulator() -> None:
    res = run(["osascript", "-e", 'tell application "Simulator" to activate'])
    if res.returncode != 0:
        raise RuntimeError(f"Failed to activate Simulator: {res.stderr.strip()}")
    time.sleep(0.15)


def tap_points(coords: List[Tuple[int, int]], delay_s: float = 0.12) -> None:
    """Tap a sequence of absolute macOS screen coordinates using native CGEvent."""
    bin_path = ensure_sim_input()
    args = [bin_path, "seq", str(round(delay_s * 1000))]
    for x, y in coords:
        args.extend([str(x), str(y)])
    res = run(args, timeout=max(15, int(len(coords) * (delay_s + 0.1)) + 10))
    if res.returncode != 0:
        raise RuntimeError(f"Tap sequence failed: {res.stderr.strip()}")


def tap_tab(viewport: Tuple[int, int, int, int], tab: str, wait: float = 0.8) -> None:
    gx, gy, gw, gh = viewport
    x = gx + round(gw * TAB_X_FRAC[tab])
    y = gy + round(gh * TAB_Y_FRAC)
    bin_path = ensure_sim_input()
    res = run([bin_path, "tap", str(x), str(y)], timeout=10)
    if res.returncode != 0:
        raise RuntimeError(f"Tap failed ({tab}): {res.stderr.strip()}")
    if wait > 0:
        time.sleep(wait)


def tap_tab_sequence(
    viewport: Tuple[int, int, int, int],
    tabs: List[str],
    delay_s: float = 0.10,
    settle_s: float = 0.9,
) -> None:
    gx, gy, gw, gh = viewport
    coords = [(gx + round(gw * TAB_X_FRAC[t]), gy + round(gh * TAB_Y_FRAC)) for t in tabs]
    tap_points(coords, delay_s=delay_s)
    if settle_s > 0:
        time.sleep(settle_s)


def drag_between_tabs(viewport: Tuple[int, int, int, int], start_tab: str, end_tab: str, settle_s: float = 0.9) -> None:
    """Perform a synthetic horizontal drag across the tab bar using native CGEvent."""
    gx, gy, gw, gh = viewport
    x1 = gx + round(gw * TAB_X_FRAC[start_tab])
    x2 = gx + round(gw * TAB_X_FRAC[end_tab])
    y = gy + round(gh * TAB_Y_FRAC)
    bin_path = ensure_sim_input()
    res = run([bin_path, "drag", str(x1), str(y), str(x2), str(y), "12", "18"], timeout=15)
    if res.returncode != 0:
        raise RuntimeError(f"Swipe gesture failed: {res.stderr.strip()}")
    if settle_s > 0:
        time.sleep(settle_s)


def screenshot(udid: str, name: str) -> str:
    path = os.path.join(OUT_DIR, f"{name}.png")
    res = run(["xcrun", "simctl", "io", udid, "screenshot", path], timeout=20)
    if res.returncode != 0:
        raise RuntimeError(f"Screenshot failed ({name}): {res.stderr.strip()}")
    return path


class PNGImage:
    """Pure-stdlib RGBA PNG reader for pixel assertions."""

    def __init__(self, path: str):
        with open(path, "rb") as f:
            if f.read(8) != b"\x89PNG\r\n\x1a\n":
                raise ValueError(f"Not a PNG file: {path}")
            idat = bytearray()
            w = h = bd = ct = 0
            while True:
                hdr = f.read(8)
                if not hdr:
                    break
                length, ctype = struct.unpack(">I4s", hdr)
                data = f.read(length)
                f.read(4)  # CRC
                if ctype == b"IHDR":
                    w, h, bd, ct = struct.unpack(">IIBB", data[:10])
                    if bd != 8 or ct not in (2, 6):
                        raise ValueError(f"Unsupported PNG format: bit_depth={bd}, color_type={ct}")
                elif ctype == b"IDAT":
                    idat.extend(data)
                elif ctype == b"IEND":
                    break
        raw = zlib.decompress(bytes(idat))
        bpp = 4 if ct == 6 else 3
        stride = w * bpp
        pixels = bytearray(h * w * 4)
        prev = bytearray(stride)
        pos = 0
        for y in range(h):
            ftype = raw[pos]
            pos += 1
            row = bytearray(raw[pos : pos + stride])
            pos += stride
            if ftype == 1:
                for i in range(bpp, stride):
                    row[i] = (row[i] + row[i - bpp]) & 0xFF
            elif ftype == 2:
                for i in range(stride):
                    row[i] = (row[i] + prev[i]) & 0xFF
            elif ftype == 3:
                for i in range(stride):
                    a = row[i - bpp] if i >= bpp else 0
                    row[i] = (row[i] + ((a + prev[i]) >> 1)) & 0xFF
            elif ftype == 4:
                for i in range(stride):
                    a = row[i - bpp] if i >= bpp else 0
                    b = prev[i]
                    c = prev[i - bpp] if i >= bpp else 0
                    p = a + b - c
                    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                    pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                    row[i] = (row[i] + pr) & 0xFF
            prev = row
            base = y * w * 4
            if bpp == 4:
                pixels[base : base + w * 4] = row
            else:
                for x in range(w):
                    pixels[base + x * 4] = row[x * 3]
                    pixels[base + x * 4 + 1] = row[x * 3 + 1]
                    pixels[base + x * 4 + 2] = row[x * 3 + 2]
                    pixels[base + x * 4 + 3] = 255
        self.width = w
        self.height = h
        self.pixels = pixels

    def rgb(self, x: int, y: int) -> Tuple[int, int, int]:
        x = max(0, min(self.width - 1, x))
        y = max(0, min(self.height - 1, y))
        i = (y * self.width + x) * 4
        return self.pixels[i], self.pixels[i + 1], self.pixels[i + 2]


def color_dist(a: Tuple[int, int, int], b: Tuple[int, int, int]) -> float:
    return max(abs(a[0] - b[0]), abs(a[1] - b[1]), abs(a[2] - b[2]))


def median_rgb(samples: List[Tuple[int, int, int]]) -> Tuple[int, int, int]:
    rs = sorted(s[0] for s in samples)
    gs = sorted(s[1] for s in samples)
    bs = sorted(s[2] for s in samples)
    mid = len(samples) // 2
    return rs[mid], gs[mid], bs[mid]


def inspect_tab_bar(img: PNGImage) -> Dict[str, object]:
    """
    Measure tab bar capsule background, per-tab active pill state,
    blue label presence, and circular halo artifact around each icon.
    """
    w, h = img.width, img.height
    # Reference divider gaps between tabs (never covered by halo/pill when inspecting upper row)
    gap_xs = [round(w * f) for f in (0.278, 0.498, 0.719)]
    bar_center_y = round(h * TAB_Y_FRAC)
    top_inner_y = bar_center_y - round(h * 0.025)   # inside pill top (halo overflows even above this)
    halo_top_y = bar_center_y - round(h * 0.031)    # ABOVE pill top edge, right where frozen iconHalo sticks out!
    halo_side_y = bar_center_y - round(h * 0.015)   # left/right of icon inside iconHalo radius
    pill_bot_y = bar_center_y + round(h * 0.022)    # lower edge of active pill (below label)
    label_y0 = bar_center_y + round(h * 0.008)
    label_y1 = bar_center_y + round(h * 0.020)

    # Capsule baseline background sampled from horizontal gaps above the pill line
    bg_samples = [img.rgb(x, halo_top_y) for x in gap_xs] + [img.rgb(x, pill_bot_y) for x in gap_xs]
    capsule_bg = median_rgb(bg_samples)

    # Check each tab
    tabs_info: Dict[str, Dict[str, object]] = {}
    for name in TAB_NAMES:
        cx = round(w * TAB_X_FRAC[name])
        dx_halo = round(w * 0.038)   # ~46px on 1206w: outside icon (20pt) but inside expanded halo (43pt)
        dx_pill = round(w * 0.068)   # ~82px on 1206w: well inside active pill, outside halo radius

        # Label blue pixel count (works for primary #3F76FF or any saturated blue/accent)
        blue_pixels = 0
        for y in range(label_y0, label_y1, 2):
            for x in range(cx - round(w * 0.055), cx + round(w * 0.055), 2):
                r, g, b = img.rgb(x, y)
                if b > 170 and (b - r) > 70:
                    blue_pixels += 1

        halo_top_rgb = img.rgb(cx, halo_top_y)
        halo_left_rgb = img.rgb(cx - dx_halo, halo_side_y)
        halo_right_rgb = img.rgb(cx + dx_halo, halo_side_y)
        pill_left_rgb = img.rgb(cx - dx_pill, pill_bot_y)
        pill_right_rgb = img.rgb(cx + dx_pill, pill_bot_y)
        pill_bot_rgb = img.rgb(cx, pill_bot_y)
        top_inner_rgb = img.rgb(cx, top_inner_y)

        halo_top_delta = color_dist(halo_top_rgb, capsule_bg)
        halo_left_delta = color_dist(halo_left_rgb, capsule_bg)
        halo_right_delta = color_dist(halo_right_rgb, capsule_bg)
        pill_delta = max(
            color_dist(pill_bot_rgb, capsule_bg),
            color_dist(pill_left_rgb, capsule_bg),
            color_dist(pill_right_rgb, capsule_bg),
        )

        # Stuck halo signature on an UNSELECTED tab:
        # Either the top edge above the pill differs from capsule_bg,
        # OR the ring left/right of the icon differs from capsule_bg.
        halo_artifact_delta = max(halo_top_delta, halo_left_delta, halo_right_delta)

        tabs_info[name] = {
            "cx": cx,
            "blue_pixels": blue_pixels,
            "halo_top_rgb": halo_top_rgb,
            "halo_left_rgb": halo_left_rgb,
            "halo_right_rgb": halo_right_rgb,
            "top_inner_rgb": top_inner_rgb,
            "pill_bot_rgb": pill_bot_rgb,
            "halo_top_delta": halo_top_delta,
            "halo_left_delta": halo_left_delta,
            "halo_right_delta": halo_right_delta,
            "halo_artifact_delta": halo_artifact_delta,
            "pill_delta": pill_delta,
        }

    # Selected tab = tab with highest blue label pixel count
    selected = max(TAB_NAMES, key=lambda n: int(tabs_info[n]["blue_pixels"]))
    return {
        "capsule_bg": capsule_bg,
        "selected": selected,
        "tabs": tabs_info,
        "coords": {
            "halo_top_y": halo_top_y,
            "halo_side_y": halo_side_y,
            "pill_bot_y": pill_bot_y,
        },
    }


def assert_clean_tab_state(
    img_path: str,
    expected_selected: str,
    max_unselected_delta: float = 4.0,
) -> Tuple[bool, str]:
    img = PNGImage(img_path)
    info = inspect_tab_bar(img)
    actual_selected = info["selected"]
    capsule_bg = info["capsule_bg"]
    tabs = info["tabs"]

    issues: List[str] = []
    if actual_selected != expected_selected:
        issues.append(
            f"expected selected={expected_selected}, got {actual_selected} "
            f"(blue_px={ {n: tabs[n]['blue_pixels'] for n in TAB_NAMES} })"
        )

    sel_pill_delta = tabs[expected_selected]["pill_delta"]
    if sel_pill_delta < 6.0:
        issues.append(
            f"selected tab {expected_selected} missing pill background contrast "
            f"(pill_delta={sel_pill_delta:.1f}, capsule_bg={capsule_bg}, pill={tabs[expected_selected]['pill_bot_rgb']})"
        )

    # Even on the SELECTED tab after settling, halo_top_y (above the pill) must match capsule_bg
    sel_top_delta = tabs[expected_selected]["halo_top_delta"]
    if sel_top_delta > max_unselected_delta:
        issues.append(
            f"selected tab {expected_selected} has lingering halo above pill "
            f"(halo_top_delta={sel_top_delta:.1f}, rgb={tabs[expected_selected]['halo_top_rgb']} vs bg={capsule_bg})"
        )

    for name in TAB_NAMES:
        if name == expected_selected:
            continue
        t = tabs[name]
        if t["halo_artifact_delta"] > max_unselected_delta:
            issues.append(
                f"STUCK HALO on unselected tab {name}: delta={t['halo_artifact_delta']:.1f} "
                f"(top={t['halo_top_rgb']} d={t['halo_top_delta']:.0f}, "
                f"left={t['halo_left_rgb']} d={t['halo_left_delta']:.0f}, "
                f"right={t['halo_right_rgb']} d={t['halo_right_delta']:.0f}, "
                f"capsule_bg={capsule_bg})"
            )
        if t["blue_pixels"] > 2:
            issues.append(f"unexpected blue label pixels on unselected tab {name}: {t['blue_pixels']}")

    if issues:
        return False, " | ".join(issues)
    return True, (
        f"selected={actual_selected} pill_delta={sel_pill_delta:.0f} "
        f"capsule_bg={capsule_bg} "
        f"max_unselected_delta={max(tabs[n]['halo_artifact_delta'] for n in TAB_NAMES if n != expected_selected):.0f}"
    )


def record(tid: str, name: str, ok: bool, detail: str) -> None:
    status = "PASS" if ok else "FAIL"
    RESULTS.append((tid, name, status, detail))
    icon = "PASS" if ok else "FAIL"
    print(f"[{icon}] {tid} {name}: {detail}")


def main() -> int:
    print(f"=== Bottom Tab Bar E2E QA (output: {OUT_DIR}) ===")
    udid = get_booted_udid()
    viewport = get_simulator_viewport()
    ensure_sim_input()
    activate_simulator()
    print(f"Simulator UDID: {udid}")
    print(f"Simulator Viewport: x={viewport[0]} y={viewport[1]} w={viewport[2]} h={viewport[3]}")

    # Helper to reset cleanly to Home and allow any prior animations to settle
    def reset_to_home() -> None:
        tap_tab(viewport, "Home", wait=0.9)

    # T1: Baseline Home tab state
    try:
        reset_to_home()
        p = screenshot(udid, "t1_baseline_home")
        ok, detail = assert_clean_tab_state(p, "Home")
        record("T1", "Baseline Home selected state & no ghost halos", ok, detail)
    except Exception as exc:
        record("T1", "Baseline Home selected state & no ghost halos", False, str(exc))

    # T2: Slow sequential walk across all 4 tabs
    try:
        t2_ok = True
        t2_details = []
        for tab in ["Issues", "Chat", "Settings", "Home"]:
            tap_tab(viewport, tab, wait=0.8)
            p = screenshot(udid, f"t2_slow_{tab.lower()}")
            ok, detail = assert_clean_tab_state(p, tab)
            if not ok:
                t2_ok = False
                t2_details.append(f"{tab}: {detail}")
            else:
                t2_details.append(f"{tab}:OK")
        record("T2", "Slow sequential tab walk (Home->Issues->Chat->Settings->Home)", t2_ok, " ; ".join(t2_details))
    except Exception as exc:
        record("T2", "Slow sequential tab walk", False, str(exc))

    # T3: Rapid Issues <-> Chat switching, settling on Chat (exact user repro!)
    try:
        seq = ["Issues", "Chat"] * 6  # 12 rapid taps, ends on Chat
        tap_tab_sequence(viewport, seq, delay_s=0.10, settle_s=0.9)
        p = screenshot(udid, "t3_rapid_issues_chat_end_chat")
        ok, detail = assert_clean_tab_state(p, "Chat")
        record("T3", "Rapid Issues<->Chat (12 taps @100ms), settle on Chat", ok, detail)
    except Exception as exc:
        record("T3", "Rapid Issues<->Chat (settle on Chat)", False, str(exc))

    # T4: Rapid Issues <-> Chat switching, settling on Issues
    try:
        seq = ["Chat", "Issues"] * 6  # 12 rapid taps, ends on Issues
        tap_tab_sequence(viewport, seq, delay_s=0.10, settle_s=0.9)
        p = screenshot(udid, "t4_rapid_issues_chat_end_issues")
        ok, detail = assert_clean_tab_state(p, "Issues")
        record("T4", "Rapid Issues<->Chat (12 taps @100ms), settle on Issues", ok, detail)
    except Exception as exc:
        record("T4", "Rapid Issues<->Chat (settle on Issues)", False, str(exc))

    # T5: Navigate away to Home after rapid Issues<->Chat to check halo persistence
    try:
        tap_tab_sequence(viewport, ["Issues", "Chat", "Issues", "Chat", "Home"], delay_s=0.09, settle_s=0.9)
        p = screenshot(udid, "t5_after_rapid_go_home")
        ok, detail = assert_clean_tab_state(p, "Home")
        record("T5", "Halo non-persistence on Home after rapid Issues<->Chat", ok, detail)
    except Exception as exc:
        record("T5", "Halo non-persistence on Home after rapid Issues<->Chat", False, str(exc))

    # T6: Rapid Home <-> Issues & Chat <-> Settings
    try:
        tap_tab_sequence(viewport, ["Home", "Issues"] * 4 + ["Chat"], delay_s=0.10, settle_s=0.9)
        p1 = screenshot(udid, "t6a_rapid_home_issues_end_chat")
        ok1, d1 = assert_clean_tab_state(p1, "Chat")

        tap_tab_sequence(viewport, ["Settings", "Chat"] * 4 + ["Home"], delay_s=0.10, settle_s=0.9)
        p2 = screenshot(udid, "t6b_rapid_settings_chat_end_home")
        ok2, d2 = assert_clean_tab_state(p2, "Home")

        record("T6", "Rapid Home<->Issues and Settings<->Chat switching", ok1 and ok2, f"A=({d1}) ; B=({d2})")
    except Exception as exc:
        record("T6", "Rapid Home<->Issues and Settings<->Chat switching", False, str(exc))

    # T7: Repeated same-tab tap on Issues then quick switch to Chat
    try:
        tap_tab(viewport, "Issues", wait=0.5)
        tap_tab_sequence(viewport, ["Issues", "Issues", "Issues", "Chat"], delay_s=0.08, settle_s=0.9)
        p = screenshot(udid, "t7_retrigger_issues_then_chat")
        ok, detail = assert_clean_tab_state(p, "Chat")
        record("T7", "Same-tab re-tap on Issues then quick blur to Chat", ok, detail)
    except Exception as exc:
        record("T7", "Same-tab re-tap on Issues then quick blur to Chat", False, str(exc))

    # T8: Horizontal pan/swipe gesture across tab bar
    try:
        tap_tab(viewport, "Issues", wait=0.6)
        drag_between_tabs(viewport, "Issues", "Chat", settle_s=0.9)
        p1 = screenshot(udid, "t8a_swipe_issues_to_chat")
        ok1, d1 = assert_clean_tab_state(p1, "Chat")

        drag_between_tabs(viewport, "Chat", "Home", settle_s=0.9)
        p2 = screenshot(udid, "t8b_swipe_chat_to_home")
        ok2, d2 = assert_clean_tab_state(p2, "Home")

        record("T8", "Horizontal pan/swipe gesture across tab bar", ok1 and ok2, f"Issues->Chat=({d1}) ; Chat->Home=({d2})")
    except Exception as exc:
        record("T8", "Horizontal pan/swipe gesture across tab bar", False, str(exc))

    passed = sum(1 for _, _, s, _ in RESULTS if s == "PASS")
    failed = sum(1 for _, _, s, _ in RESULTS if s == "FAIL")
    print(f"\n=== SUMMARY: {passed} passed, {failed} failed (total {len(RESULTS)}) ===")
    print(f"Screenshots saved in: {OUT_DIR}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
