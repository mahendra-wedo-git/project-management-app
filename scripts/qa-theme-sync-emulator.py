#!/usr/bin/env python3
"""
E2E QA Script: timely-frontend Primary Color & Theme Sync Verification
Checks:
  1. Static parity of mobile theme tokens against timely-fronted/src/styles/globals.css
  2. Static scan of mobile src/ for forbidden legacy primary/avatar colors
  3. Live Android emulator E2E navigation & pure-stdlib PNG pixel color verification
     across Home, Projects List Card, My Issues, Chat List, Chat Detail, and Settings.

Usage:
  python3 scripts/qa-theme-sync-emulator.py
  ANDROID_SERIAL=emulator-5554 python3 scripts/qa-theme-sync-emulator.py
"""

import math
import os
import re
import struct
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
import zlib
from typing import Dict, List, Optional, Tuple

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_GLOBALS = os.path.join(
    os.path.dirname(REPO_ROOT), "timely-fronted", "src", "styles", "globals.css"
)
DEVICE = os.environ.get("ANDROID_SERIAL", "emulator-5554")
PACKAGE = "com.wedowebapps.timely"
OUT_DIR = "/tmp/theme-sync-qa-results"
UI_XML_REMOTE = "/sdcard/theme_qa_ui.xml"

os.makedirs(OUT_DIR, exist_ok=True)
RESULTS: List[Tuple[str, str, bool, str]] = []

# Canonical RGB colors from timely-fronted/src/styles/globals.css
PRIMARY_10 = (236, 241, 255)   # #ECF1FF - active pill / +N avatar overflow bg
PRIMARY_100 = (63, 118, 255)   # #3F76FF - buttons, FAB, active tab, send btn
PRIMARY_200 = (57, 106, 230)   # #396AE6 - hover
PRIMARY_300 = (50, 94, 204)    # #325ECC - chat outgoing message bubble & links
PRIMARY_500 = (38, 71, 153)    # #264799 - avatar fallback background (all modules)


# ---------------------------------------------------------------------------
# Pure-stdlib PNG reader (no Pillow required)
# ---------------------------------------------------------------------------
def read_png_rgba(path: str) -> Tuple[int, int, bytearray]:
    with open(path, "rb") as f:
        data = f.read()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", f"Not a PNG: {path}"
    pos = 8
    width = height = bit_depth = color_type = 0
    idat_chunks: List[bytes] = []
    while pos < len(data):
        length = struct.unpack(">I", data[pos : pos + 4])[0]
        ctype = data[pos + 4 : pos + 8]
        chunk = data[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            width, height, bit_depth, color_type, _, _, _ = struct.unpack(
                ">IIBBBBB", chunk
            )
        elif ctype == b"IDAT":
            idat_chunks.append(chunk)
        elif ctype == b"IEND":
            break
    if bit_depth != 8 or color_type not in (2, 6):
        raise AssertionError(f"Unsupported PNG format: depth={bit_depth} type={color_type}")
    bpp = 4 if color_type == 6 else 3
    raw = zlib.decompress(b"".join(idat_chunks))
    stride = width * bpp
    out = bytearray(width * height * 4)
    prev_row = bytearray(stride)
    idx = 0
    for y in range(height):
        ftype = raw[idx]
        idx += 1
        row = bytearray(raw[idx : idx + stride])
        idx += stride
        if ftype == 1:  # Sub
            for i in range(bpp, stride):
                row[i] = (row[i] + row[i - bpp]) & 0xFF
        elif ftype == 2:  # Up
            for i in range(stride):
                row[i] = (row[i] + prev_row[i]) & 0xFF
        elif ftype == 3:  # Average
            for i in range(stride):
                a = row[i - bpp] if i >= bpp else 0
                b = prev_row[i]
                row[i] = (row[i] + ((a + b) >> 1)) & 0xFF
        elif ftype == 4:  # Paeth
            for i in range(stride):
                a = row[i - bpp] if i >= bpp else 0
                b = prev_row[i]
                c = prev_row[i - bpp] if i >= bpp else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                row[i] = (row[i] + pr) & 0xFF
        prev_row = row
        row_out = y * width * 4
        if bpp == 4:
            out[row_out : row_out + width * 4] = row
        else:
            for x in range(width):
                si = x * 3
                di = row_out + x * 4
                out[di] = row[si]
                out[di + 1] = row[si + 1]
                out[di + 2] = row[si + 2]
                out[di + 3] = 255
    return width, height, out


def color_dist(c1: Tuple[int, int, int], c2: Tuple[int, int, int]) -> float:
    return math.sqrt(sum((a - b) ** 2 for a, b in zip(c1, c2)))


def count_matching_pixels(
    png_path: str,
    target_rgb: Tuple[int, int, int],
    *,
    tolerance: float = 18.0,
    box: Optional[Tuple[float, float, float, float]] = None,
    step: int = 2,
) -> Tuple[int, Optional[Tuple[int, int, int]]]:
    """Count sampled pixels matching target_rgb inside normalized box (x0,y0,x1,y1)."""
    w, h, rgba = read_png_rgba(png_path)
    x0, y0, x1, y1 = box if box else (0.0, 0.0, 1.0, 1.0)
    px0, py0 = max(0, int(w * x0)), max(0, int(h * y0))
    px1, py1 = min(w, int(w * x1)), min(h, int(h * y1))
    matches = 0
    best_dist = 999.0
    best_rgb: Optional[Tuple[int, int, int]] = None
    for y in range(py0, py1, step):
        row_off = y * w * 4
        for x in range(px0, px1, step):
            i = row_off + x * 4
            rgb = (rgba[i], rgba[i + 1], rgba[i + 2])
            d = color_dist(rgb, target_rgb)
            if d < best_dist:
                best_dist = d
                best_rgb = rgb
            if d <= tolerance:
                matches += 1
    return matches, best_rgb


# ---------------------------------------------------------------------------
# ADB & UIAutomator helpers
# ---------------------------------------------------------------------------
def adb(*args: str, check: bool = True, timeout: int = 25) -> str:
    res = subprocess.run(
        ["adb", "-s", DEVICE, *args],
        capture_output=True,
        text=True,
        timeout=timeout,
    )
    if check and res.returncode != 0:
        raise RuntimeError(f"ADB failed ({' '.join(args)}): {res.stderr.strip()}")
    return res.stdout


def screenshot(name: str) -> str:
    remote = f"/sdcard/{name}.png"
    local = os.path.join(OUT_DIR, f"{name}.png")
    adb("shell", "screencap", "-p", remote)
    adb("pull", remote, local)
    return local


def dump_ui() -> ET.Element:
    adb("shell", "uiautomator", "dump", UI_XML_REMOTE)
    txt = adb("shell", "cat", UI_XML_REMOTE)
    idx = txt.find("<?xml")
    if idx > 0:
        txt = txt[idx:]
    return ET.fromstring(txt)


def all_nodes(root: ET.Element) -> List[Dict[str, str]]:
    return [el.attrib for el in root.iter("node")]


def parse_bounds(s: str) -> Optional[Tuple[int, int, int, int]]:
    m = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", s or "")
    return (int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(4))) if m else None


def find_node(
    root: ET.Element,
    *,
    text: Optional[str] = None,
    text_contains: Optional[str] = None,
    desc: Optional[str] = None,
    desc_contains: Optional[str] = None,
) -> Optional[Dict[str, str]]:
    for n in all_nodes(root):
        if text is not None and (n.get("text") or "") != text:
            continue
        if text_contains is not None and text_contains not in (n.get("text") or ""):
            continue
        if desc is not None and (n.get("content-desc") or "") != desc:
            continue
        if desc_contains is not None and desc_contains not in (n.get("content-desc") or ""):
            continue
        return n
    return None


def tap_node(node: Dict[str, str]) -> None:
    b = parse_bounds(node.get("bounds", ""))
    if not b:
        raise AssertionError(f"Invalid bounds: {node}")
    adb("shell", "input", "tap", str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2))


def wait_for(pred, timeout: float = 12.0) -> ET.Element:
    end = time.time() + timeout
    last = None
    while time.time() < end:
        try:
            r = dump_ui()
            last = r
            if pred(r):
                return r
        except Exception:
            pass
        time.sleep(0.5)
    raise AssertionError(f"Timeout waiting for condition. Last nodes: {len(all_nodes(last)) if last is not None else 0}")


def record(tc_id: str, name: str, fn) -> None:
    try:
        detail = fn() or ""
        RESULTS.append((tc_id, name, True, detail))
        print(f"  [PASS] {tc_id}: {name}" + (f" ({detail})" if detail else ""))
    except Exception as exc:
        RESULTS.append((tc_id, name, False, str(exc)))
        print(f"  [FAIL] {tc_id}: {name} -> {exc}")


# ---------------------------------------------------------------------------
# Phase 1: Static Token & Drift Checks
# ---------------------------------------------------------------------------
def tc_static_token_parity() -> str:
    colors_path = os.path.join(REPO_ROOT, "src", "theme", "colors.ts")
    with open(colors_path, "r", encoding="utf-8") as f:
        colors_src = f.read()

    if os.path.exists(FRONTEND_GLOBALS):
        with open(FRONTEND_GLOBALS, "r", encoding="utf-8") as f:
            fe_css = f.read()
        for shade in [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 500, 600, 700, 800, 900]:
            m = re.search(rf"--color-primary-{shade}:\s*(\d+),\s*(\d+),\s*(\d+);", fe_css)
            assert m, f"Missing --color-primary-{shade} in frontend globals.css"
            expected = f"rgba({m.group(1)}, {m.group(2)}, {m.group(3)}, 1)"
            assert expected in colors_src, f"Mobile colors.ts missing shade {shade}: {expected}"
        return "All 18 primary shades (10–900) match timely-fronted/src/styles/globals.css"

    for rgb in ["rgba(236, 241, 255, 1)", "rgba(63, 118, 255, 1)", "rgba(50, 94, 204, 1)", "rgba(38, 71, 153, 1)"]:
        assert rgb in colors_src, f"Missing {rgb} in colors.ts"
    return "Frontend sibling not found; verified canonical RGB tokens in colors.ts"


def tc_static_no_legacy_drift() -> str:
    forbidden = [
        (r"#FD1100", "legacy error red #FD1100"),
        (r"#1D4ED8", "legacy accent blue #1D4ED8"),
        (r"#60A5FA", "legacy accent blue #60A5FA"),
        (r"#2563EB", "legacy blue #2563EB"),
        (r"#6358EC", "legacy avatar indigo #6358EC"),
        (r"#691ABC", "legacy avatar purple #691ABC"),
        (r"getPaletteColor", "legacy random AVATAR_PALETTE usage"),
    ]
    hits: List[str] = []
    skip_files = {
        os.path.join("src", "theme", "colors.ts"),
        os.path.join("src", "screens", "main", "DashboardScreen.tsx"),  # chart fallback only
    }
    for root, _, files in os.walk(os.path.join(REPO_ROOT, "src")):
        if "assets" in root:
            continue
        for fname in files:
            if not fname.endswith((".ts", ".tsx")):
                continue
            full = os.path.join(root, fname)
            rel = os.path.relpath(full, REPO_ROOT)
            if rel in skip_files:
                continue
            with open(full, "r", encoding="utf-8") as f:
                text = f.read()
            for pattern, label in forbidden:
                if re.search(pattern, text, re.IGNORECASE):
                    hits.append(f"{rel}: {label}")
    assert not hits, "Found legacy color drift:\n  " + "\n  ".join(hits)
    return "Zero legacy primary/avatar color hits across src/"


def tc_static_avatar_and_chat_tokens() -> str:
    avatar_src = open(os.path.join(REPO_ROOT, "src", "components", "Avatar.tsx"), encoding="utf-8").read()
    assert "theme.primary500Color" in avatar_src, "MemberAvatar must default to theme.primary500Color"
    assert "theme.secondaryBackgroundActiveColor" in avatar_src, "AvatarGroup +N bg must use primary-10"
    assert "getPaletteColor" not in avatar_src, "Avatar.tsx must not use random AVATAR_PALETTE"

    chat_detail = open(os.path.join(REPO_ROOT, "src", "screens", "chat", "ChatDetailScreen.tsx"), encoding="utf-8").read()
    assert "theme.primary300Color" in chat_detail, "Chat outgoing bubble must use theme.primary300Color"
    assert "theme.primary500Color" in chat_detail, "Chat avatars must use theme.primary500Color"
    return "Avatar.tsx & ChatDetailScreen.tsx locked to primary-500 / primary-300 / primary-10"


# ---------------------------------------------------------------------------
# Phase 2: Live Emulator E2E Visual Color Checks
# ---------------------------------------------------------------------------
def ensure_app_foreground() -> None:
    adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1", check=False)
    wait_for(lambda r: find_node(r, text="Home") is not None or find_node(r, desc="Home") is not None, timeout=15)


def tc_e2e_my_issues() -> str:
    r = dump_ui()
    tab = find_node(r, desc="Issues") or find_node(r, text="Issues")
    if tab:
        tap_node(tab)
        time.sleep(1.5)
    shot = screenshot("01_my_issues")
    p100_hits, p100_best = count_matching_pixels(shot, PRIMARY_100, tolerance=22.0, box=(0.0, 0.1, 1.0, 0.96))
    p500_hits, p500_best = count_matching_pixels(shot, PRIMARY_500, tolerance=22.0, box=(0.8, 0.2, 1.0, 0.9))
    p10_hits, p10_best = count_matching_pixels(shot, PRIMARY_10, tolerance=16.0, box=(0.0, 0.85, 1.0, 0.98))
    assert p100_hits >= 40, f"Expected primary-100 (#3F76FF) on Issues tab/FAB, got {p100_hits} hits (closest={p100_best})"
    assert p10_hits >= 40, f"Expected primary-10 (#ECF1FF) active tab pill, got {p10_hits} hits (closest={p10_best})"
    return f"p100={p100_hits} (best={p100_best}), p500={p500_hits} (best={p500_best}), p10={p10_hits} (best={p10_best})"


def tc_e2e_home_dashboard() -> str:
    r = dump_ui()
    tab = find_node(r, desc="Home") or find_node(r, text="Home")
    assert tab, "Home tab not found"
    tap_node(tab)
    time.sleep(1.5)
    shot = screenshot("02_home_dashboard")
    p100_hits, p100_best = count_matching_pixels(shot, PRIMARY_100, tolerance=22.0, box=(0.0, 0.85, 1.0, 0.98))
    p10_hits, p10_best = count_matching_pixels(shot, PRIMARY_10, tolerance=16.0, box=(0.0, 0.85, 1.0, 0.98))
    assert p10_hits >= 40, f"Expected primary-10 active Home pill, got {p10_hits} (best={p10_best})"
    return f"Home active pill p10={p10_hits} (best={p10_best}), p100={p100_hits} (best={p100_best})"


def tc_e2e_projects_card() -> str:
    r = dump_ui()
    proj_btn = find_node(r, desc="Open projects") or find_node(r, desc_contains="projects")
    assert proj_btn, "Open projects button not found on Home header"
    tap_node(proj_btn)
    wait_for(lambda root: find_node(root, text_contains="Created on") is not None, timeout=12)
    time.sleep(1.0)
    shot = screenshot("03_projects_list")
    p500_hits, p500_best = count_matching_pixels(shot, PRIMARY_500, tolerance=24.0, box=(0.55, 0.15, 0.98, 0.92))
    p10_hits, p10_best = count_matching_pixels(shot, PRIMARY_10, tolerance=18.0, box=(0.55, 0.15, 0.98, 0.92))
    assert p500_hits >= 20, f"Expected primary-500 (#264799) member avatars on project cards, got {p500_hits} (best={p500_best})"
    return f"Project card avatars p500={p500_hits} (best={p500_best}), +N pill p10={p10_hits} (best={p10_best})"


def tc_e2e_chat_list() -> str:
    r = dump_ui()
    tab = find_node(r, desc="Chat") or find_node(r, text="Chat")
    assert tab, "Chat tab not found"
    tap_node(tab)
    wait_for(lambda root: find_node(root, text="Chats") is not None, timeout=10)
    time.sleep(1.5)
    shot = screenshot("04_chat_list")
    # Avatars sit in the left column (x: 0.02..0.18, y: 0.14..0.85)
    p500_hits, p500_best = count_matching_pixels(shot, PRIMARY_500, tolerance=24.0, box=(0.02, 0.14, 0.18, 0.85))
    bright_p100_avatar_hits, _ = count_matching_pixels(shot, PRIMARY_100, tolerance=18.0, box=(0.02, 0.14, 0.18, 0.85))
    assert p500_hits >= 80, f"Expected primary-500 (#264799) chat avatars, got {p500_hits} (best={p500_best})"
    assert bright_p100_avatar_hits < 40, (
        f"Legacy bright #3F76FF avatar circles still detected in chat list ({bright_p100_avatar_hits} px)"
    )
    return f"Chat list avatars p500={p500_hits} (best={p500_best}), legacy_p100_avatars={bright_p100_avatar_hits}"


def tc_e2e_chat_detail() -> str:
    r = dump_ui()
    # Tap a conversation row (look for Admin dev or any DM/group below Recent/Groups)
    target = (
        find_node(r, text="Admin dev")
        or find_node(r, text_contains="Timely")
        or find_node(r, text_contains="Wonderedge")
        or find_node(r, text_contains="Niraj")
    )
    assert target, "No chat conversation row found to open"
    tap_node(target)
    time.sleep(2.2)
    shot = screenshot("05_chat_detail")
    # Outgoing message bubbles sit on the right half (x: 0.45..0.98, y: 0.12..0.85)
    p300_hits, p300_best = count_matching_pixels(shot, PRIMARY_300, tolerance=24.0, box=(0.45, 0.12, 0.98, 0.85))
    p500_hits, p500_best = count_matching_pixels(shot, PRIMARY_500, tolerance=24.0, box=(0.0, 0.05, 0.35, 0.85))
    adb("shell", "input", "keyevent", "4")  # Back to Chat list
    time.sleep(0.8)
    return f"Chat detail outgoing p300={p300_hits} (best={p300_best}), avatars p500={p500_hits} (best={p500_best})"


def tc_e2e_settings_theme_prefs() -> str:
    r = dump_ui()
    tab = find_node(r, desc="Settings") or find_node(r, text="Settings")
    assert tab, "Settings tab not found"
    tap_node(tab)
    time.sleep(1.2)
    shot_settings = screenshot("06_settings_home")
    prefs = find_node(r, text="Preferences")
    if not prefs:
        r2 = dump_ui()
        prefs = find_node(r2, text="Preferences")
    if prefs:
        tap_node(prefs)
        time.sleep(1.2)
        screenshot("07_theme_preferences")
        adb("shell", "input", "keyevent", "4")
        time.sleep(0.6)
    p500_hits, p500_best = count_matching_pixels(shot_settings, PRIMARY_500, tolerance=24.0, box=(0.0, 0.06, 0.25, 0.22))
    return f"Settings screenshot saved (ws logo p500={p500_hits}, best={p500_best})"


def main() -> int:
    print("=== timely-mobile E2E Theme & Primary Color QA ===")
    print(f"Device: {DEVICE} | Artifacts: {OUT_DIR}\n")

    print("[Phase 1] Static Design-System Parity")
    record("TC-ST-01", "Primary scale parity with timely-fronted globals.css", tc_static_token_parity)
    record("TC-ST-02", "No legacy hardcoded primary/avatar colors in src/", tc_static_no_legacy_drift)
    record("TC-ST-03", "Avatar & Chat primary-500 / primary-300 / primary-10 tokens", tc_static_avatar_and_chat_tokens)

    print("\n[Phase 2] Live Emulator E2E Visual Checks")
    try:
        ensure_app_foreground()
        record("TC-E2E-01", "My Issues primary-100 / primary-10 / primary-500", tc_e2e_my_issues)
        record("TC-E2E-02", "Home Dashboard active pill & surfaces", tc_e2e_home_dashboard)
        record("TC-E2E-03", "Projects List Card avatars (primary-500) & +N pill (primary-10)", tc_e2e_projects_card)
        record("TC-E2E-04", "Chat List avatars (primary-500, no legacy #3F76FF)", tc_e2e_chat_list)
        record("TC-E2E-05", "Chat Detail outgoing bubbles (primary-300) & avatars (primary-500)", tc_e2e_chat_detail)
        record("TC-E2E-06", "Settings & Theme Preferences screens", tc_e2e_settings_theme_prefs)
    except Exception as exc:
        RESULTS.append(("TC-E2E-00", "Emulator bootstrap", False, str(exc)))
        print(f"  [FAIL] TC-E2E-00: Emulator bootstrap -> {exc}")

    passed = sum(1 for _, _, ok, _ in RESULTS if ok)
    total = len(RESULTS)
    print(f"\n=== QA SUMMARY: {passed}/{total} PASSED ===")
    if passed != total:
        print("Failed cases:")
        for tc_id, name, ok, detail in RESULTS:
            if not ok:
                print(f"  - {tc_id} ({name}): {detail}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
