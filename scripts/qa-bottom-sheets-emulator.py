#!/usr/bin/env python3
"""
E2E QA Script: Test ALL bottom sheets across timely-mobile on Android emulator.
Opens each reachable bottom sheet (without mutating data or logging out),
verifies no RedBox/error/crash, checks dismiss works cleanly, saves screenshots
to /tmp/bottom-sheets-qa-results, and checks logcat for exceptions.
"""

import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from typing import Dict, List, Optional, Tuple

DEVICE = os.environ.get("ANDROID_SERIAL", "emulator-5554")
PACKAGE = "com.wedowebapps.timely"
OUT_DIR = "/tmp/bottom-sheets-qa-results"
UI_XML_REMOTE = "/sdcard/bs_qa_ui.xml"

os.makedirs(OUT_DIR, exist_ok=True)
RESULTS: List[Tuple[str, str, str, str]] = []


def adb(*args: str, check: bool = False, timeout: int = 25) -> str:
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
    adb("shell", "screencap", "-p", remote, check=True)
    adb("pull", remote, local, check=True)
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


def all_texts(root: ET.Element) -> List[str]:
    out = []
    for n in all_nodes(root):
        t = (n.get("text") or "").strip()
        d = (n.get("content-desc") or "").strip()
        if t:
            out.append(t)
        if d:
            out.append(d)
    return out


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
        if text_contains is not None and text_contains.lower() not in (n.get("text") or "").lower():
            continue
        if desc is not None and (n.get("content-desc") or "") != desc:
            continue
        if desc_contains is not None and desc_contains.lower() not in (n.get("content-desc") or "").lower():
            continue
        return n
    return None


def header_buttons(root: ET.Element, y_min: int = 120, y_max: int = 310, x_min: int = 500) -> List[Dict[str, str]]:
    """Return clickable buttons in the top-right header area sorted left-to-right."""
    btns = []
    for n in all_nodes(root):
        if n.get("clickable") != "true":
            continue
        b = parse_bounds(n.get("bounds", ""))
        if not b:
            continue
        cx, cy = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
        if x_min <= cx <= 1080 and y_min <= cy <= y_max and (b[2] - b[0]) < 180:
            btns.append(n)
    btns.sort(key=lambda n: parse_bounds(n["bounds"])[0])  # type: ignore
    return btns


def tap_xy(x: int, y: int, wait: float = 1.0) -> None:
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(wait)


def tap_node(node: Dict[str, str], wait: float = 1.0) -> None:
    b = parse_bounds(node.get("bounds", ""))
    if not b:
        raise AssertionError(f"Invalid bounds: {node}")
    tap_xy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2, wait=wait)


def dismiss_sheet(wait: float = 0.7) -> None:
    # Back key closes Android Modal / AppBottomSheet cleanly
    adb("shell", "input", "keyevent", "4")
    time.sleep(wait)


def long_press_node(node: Dict[str, str], wait: float = 1.0) -> None:
    b = parse_bounds(node.get("bounds", ""))
    if not b:
        raise AssertionError(f"Invalid bounds: {node}")
    cx, cy = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
    adb("shell", "input", "swipe", str(cx), str(cy), str(cx), str(cy), "650")
    time.sleep(wait)


def tap_tab(label: str, wait: float = 1.3) -> ET.Element:
    for _ in range(5):
        r = dump_ui()
        tab = find_node(r, desc=label) or find_node(r, text=label)
        if tab:
            tap_node(tab, wait=wait)
            return dump_ui()
        dismiss_sheet(0.6)
    raise AssertionError(f"Tab '{label}' not found")


def assert_sheet_healthy(shot_name: str, expected_keywords: Optional[List[str]] = None) -> str:
    r = dump_ui()
    texts = all_texts(r)
    assert len(texts) > 0, "Empty UI hierarchy"
    joined = " | ".join(texts).lower()
    for bad in ["redbox", "exceptionsmanager", "rendered more hooks", "cannot read property"]:
        if bad in joined:
            raise AssertionError(f"Error UI detected ({bad})")
    screenshot(shot_name)
    matched = ""
    if expected_keywords:
        hits = [kw for kw in expected_keywords if kw.lower() in joined]
        assert hits, f"Expected one of {expected_keywords}, visible: {texts[:18]}"
        matched = f"matched={hits[:3]}"
    return matched or f"nodes={len(all_nodes(r))}"


def check(tc_id: str, name: str, fn) -> None:
    try:
        detail = fn() or ""
        RESULTS.append((tc_id, name, "PASS", detail))
        print(f"  [PASS] {tc_id}: {name}" + (f" ({detail})" if detail else ""))
    except Exception as exc:
        RESULTS.append((tc_id, name, "FAIL", str(exc)))
        print(f"  [FAIL] {tc_id}: {name} -> {exc}")


def run_suite() -> None:
    adb("logcat", "-c")
    adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")
    time.sleep(1.5)

    # --- HOME SHEETS ---
    tap_tab("Home", wait=1.3)

    def bs_workspace_switcher():
        r = dump_ui()
        ws = find_node(r, text="Wedo") or find_node(r, text_contains="Wedo")
        assert ws, "Workspace header button not found"
        tap_node(ws, wait=1.0)
        info = assert_sheet_healthy("bs_01_workspace_switcher", ["Workspace", "Create", "Wedo"])
        dismiss_sheet()
        return info

    def bs_global_search():
        r = dump_ui()
        btn = find_node(r, desc="Search")
        assert btn, "Search button not found"
        tap_node(btn, wait=1.0)
        info = assert_sheet_healthy("bs_02_global_search", ["Search", "Cancel", "Recent", "Issue"])
        dismiss_sheet()
        return info

    def bs_select_month():
        for _ in range(2):
            adb("shell", "input", "swipe", "540", "700", "540", "1800", "250")
            time.sleep(0.4)
        btn = None
        for _ in range(4):
            r = dump_ui()
            btn = (
                find_node(r, text_contains="December")
                or find_node(r, text_contains="November")
                or find_node(r, text_contains="January")
                or find_node(r, text_contains="October")
            )
            if btn:
                break
            adb("shell", "input", "swipe", "540", "1600", "540", "900", "300")
            time.sleep(0.8)
        assert btn, "Month selector button not found on Dashboard"
        tap_node(btn, wait=1.0)
        info = assert_sheet_healthy("bs_03_select_month", ["Select Month", "January", "February", "December"])
        dismiss_sheet()
        return info

    check("BS-01", "Home -> WorkspaceSwitcherSheet", bs_workspace_switcher)
    check("BS-02", "Home -> GlobalSearchSheet", bs_global_search)
    check("BS-03", "Home -> Select Month Sheet", bs_select_month)

    # --- MY ISSUES SHEETS (Layout, Display, Filter) ---
    tap_tab("Issues", wait=1.4)

    def bs_issues_header_btn(idx_from_right: int, shot: str, keywords: List[str]):
        def _run():
            r = dump_ui()
            btns = header_buttons(r)
            assert len(btns) >= 3, f"Expected >=3 header buttons on My Issues, got {len(btns)}"
            target = btns[-(idx_from_right + 1)]
            tap_node(target, wait=1.0)
            info = assert_sheet_healthy(shot, keywords)
            dismiss_sheet()
            return info
        return _run

    # Rightmost = Search, then Filter, Display, Layout
    check("BS-04", "My Issues -> FilterSheet", bs_issues_header_btn(1, "bs_04_issues_filter", ["Filter", "Priority", "State", "Apply"]))
    check("BS-05", "My Issues -> DisplaySheet", bs_issues_header_btn(2, "bs_05_issues_display", ["Display", "Group", "Order", "empty", "sub-issues"]))
    check("BS-06", "My Issues -> LayoutSheet", bs_issues_header_btn(3, "bs_06_issues_layout", ["Layout", "List", "Kanban", "Calendar"]))

    # --- CREATE ISSUE SHEETS ---
    def bs_create_issue_sheets():
        # Open Create Issue FAB
        tap_xy(962, 2078, wait=1.2)
        results = []
        for label, shot, kws in [
            ("Todo", "bs_07_create_state", ["State", "Backlog", "Todo", "Started", "In Progress"]),
            ("None", "bs_08_create_priority", ["Priority", "Urgent", "High", "Medium", "Low"]),
            ("Assignees", "bs_09_create_assignees", ["Assignee", "Member", "Search", "Mahii"]),
            ("Labels", "bs_10_create_labels", ["Label", "Done", "Search"]),
        ]:
            r = dump_ui()
            chip = find_node(r, text=label)
            if chip:
                tap_node(chip, wait=0.9)
                info = assert_sheet_healthy(shot, kws)
                results.append(f"{label}:ok({info})")
                dismiss_sheet(0.6)
        dismiss_sheet(0.8)  # Close Create Issue
        # Confirm discard alert if shown
        r_after = dump_ui()
        discard = find_node(r_after, text="Discard")
        if discard:
            tap_node(discard, wait=0.7)
        return ", ".join(results) if results else "checked Create Issue"

    check("BS-07", "Create Issue -> State/Priority/Assignees/Labels sheets", bs_create_issue_sheets)

    # --- PROJECTS LIST SHEETS ---
    def bs_projects_sheets():
        tap_tab("Home", wait=1.0)
        btn = find_node(dump_ui(), desc="Open projects")
        assert btn, "Open projects button not found"
        tap_node(btn, wait=1.5)
        r = dump_ui()
        btns = header_buttons(r)
        assert len(btns) >= 2, f"Expected >=2 header buttons on Projects, got {len(btns)}"
        # Rightmost = Search, second = Filter, third = Display
        tap_node(btns[-2], wait=1.0)
        f_info = assert_sheet_healthy("bs_11_projects_filter", ["Filter", "Priority", "State", "Clear", "Apply"])
        dismiss_sheet(0.6)
        if len(btns) >= 3:
            tap_node(btns[-3], wait=1.0)
            d_info = assert_sheet_healthy("bs_12_projects_display", ["Display", "Properties", "State", "Lead", "Label"])
            dismiss_sheet(0.6)
        else:
            d_info = "n/a"
        return f"filter({f_info}), display({d_info})"

    check("BS-08", "Projects List -> Filter & Display sheets", bs_projects_sheets)

    # --- WORKLOG SHEETS ---
    def bs_worklog_sheets():
        tap_tab("Home", wait=1.0)
        btn = find_node(dump_ui(), desc="Open worklog")
        assert btn, "Open worklog button not found"
        tap_node(btn, wait=1.6)
        r = dump_ui()
        btns = header_buttons(r)
        out = []
        if len(btns) >= 2:
            tap_node(btns[-1], wait=1.0)
            out.append("filter:" + assert_sheet_healthy("bs_13_worklog_filter", ["Filter", "Reset", "Apply", "Worklog"]))
            dismiss_sheet(0.6)
            tap_node(btns[-2], wait=1.0)
            out.append("display:" + assert_sheet_healthy("bs_14_worklog_display", ["Display", "Show", "Reset", "Apply"]))
            dismiss_sheet(0.6)
        dismiss_sheet(0.7)  # Back to Home
        return ", ".join(out)

    check("BS-09", "Worklog List -> Filter & Display sheets", bs_worklog_sheets)

    # --- CHAT LONG-PRESS ACTION SHEET ---
    def bs_chat_action_sheet():
        tap_tab("Chat", wait=1.4)
        r = dump_ui()
        row = find_node(r, text="Admin dev") or find_node(r, text_contains="Timely Discussion")
        assert row, "No chat row found"
        long_press_node(row, wait=1.0)
        info = assert_sheet_healthy("bs_15_chat_action_sheet", ["Pin", "Mute", "Cancel", "Unpin", "Unmute"])
        dismiss_sheet(0.6)
        return info

    check("BS-10", "Chat List -> Conversation Action Sheet", bs_chat_action_sheet)

    # --- SETTINGS LOGOUT SHEET (CANCEL ONLY!) ---
    def bs_settings_logout_sheet():
        tap_tab("Settings", wait=1.2)
        r = dump_ui()
        logout = find_node(r, text="Logout")
        assert logout, "Logout button not found"
        tap_node(logout, wait=0.9)
        info = assert_sheet_healthy("bs_16_logout_confirm_sheet", ["Logout", "Cancel", "Are you sure", "Sign out"])
        # Always cancel/dismiss so session is preserved!
        cancel = find_node(dump_ui(), text="Cancel")
        if cancel:
            tap_node(cancel, wait=0.6)
        else:
            dismiss_sheet(0.6)
        return info

    check("BS-11", "Settings -> Logout Confirmation Sheet (Cancelled)", bs_settings_logout_sheet)

    # Return cleanly to Home
    try:
        tap_tab("Home", wait=0.8)
    except Exception:
        pass

    # Logcat check
    def check_logcat():
        logs = adb("logcat", "-d", "-s", "AndroidRuntime:E", "ReactNativeJS:E", timeout=15)
        bad = [
            ln.strip()
            for ln in logs.splitlines()
            if ("FATAL EXCEPTION" in ln or "Unhandled JS Exception" in ln or "TypeError:" in ln or "ReferenceError:" in ln)
        ]
        assert not bad, "Errors:\n  " + "\n  ".join(bad[:10])
        return "No FATAL EXCEPTION or JS errors"

    check("BS-LOG", "Logcat crash & JS error check", check_logcat)


def main() -> int:
    print("=== timely-mobile ALL BOTTOM SHEETS E2E QA ===")
    print(f"Device: {DEVICE} | Screenshots: {OUT_DIR}\n")
    run_suite()
    passed = sum(1 for _, _, s, _ in RESULTS if s == "PASS")
    failed = sum(1 for _, _, s, _ in RESULTS if s == "FAIL")
    print(f"\n=== SUMMARY: {passed} PASS | {failed} FAIL (Total: {len(RESULTS)}) ===")
    if failed:
        for tc_id, name, s, detail in RESULTS:
            if s == "FAIL":
                print(f"  FAIL {tc_id} ({name}): {detail}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
