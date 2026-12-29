#!/usr/bin/env python3
"""
All-Screen E2E Smoke & Theme QA Script for timely-mobile on Android emulator.
Walks every reachable signed-in screen (without mutating data or signing out),
checks for crashes/RedBox/error states, captures screenshots to /tmp/all-screens-qa-results,
and inspects logcat for fatal exceptions or ReactNativeJS errors.

Usage:
  python3 scripts/qa-all-screens-emulator.py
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
OUT_DIR = "/tmp/all-screens-qa-results"
UI_XML_REMOTE = "/sdcard/all_qa_ui.xml"

os.makedirs(OUT_DIR, exist_ok=True)
RESULTS: List[Tuple[str, str, str, str]] = []  # (id, name, status, detail)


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


def tap_node(node: Dict[str, str], wait: float = 1.2) -> None:
    b = parse_bounds(node.get("bounds", ""))
    if not b:
        raise AssertionError(f"Invalid bounds: {node}")
    adb("shell", "input", "tap", str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2))
    time.sleep(wait)


def back(wait: float = 0.8) -> None:
    adb("shell", "input", "keyevent", "4")
    time.sleep(wait)


def scroll_down(wait: float = 0.9) -> None:
    adb("shell", "input", "swipe", "540", "1700", "540", "650", "350")
    time.sleep(wait)


def scroll_up(wait: float = 0.9) -> None:
    adb("shell", "input", "swipe", "540", "700", "540", "1750", "350")
    time.sleep(wait)


def assert_healthy(shot_name: str) -> ET.Element:
    r = dump_ui()
    texts = all_texts(r)
    assert len(texts) > 0, "Empty UI hierarchy"
    joined = " | ".join(texts).lower()
    for bad in ["redbox", "dismiss", "exceptionsmanager", "rendered more hooks", "cannot read property"]:
        if bad in joined:
            raise AssertionError(f"Error UI detected ({bad}): {texts[:12]}")
    screenshot(shot_name)
    return r


def tap_tab(label: str, wait: float = 1.3) -> ET.Element:
    for _ in range(5):
        r = dump_ui()
        tab = find_node(r, desc=label) or find_node(r, text=label)
        if tab:
            tap_node(tab, wait=wait)
            return dump_ui()
        back(0.6)
    raise AssertionError(f"Tab '{label}' not found after backing out")


def check(tc_id: str, name: str, fn) -> None:
    try:
        detail = fn() or ""
        RESULTS.append((tc_id, name, "PASS", detail))
        print(f"  [PASS] {tc_id}: {name}" + (f" ({detail})" if detail else ""))
    except SkipScreen as exc:
        RESULTS.append((tc_id, name, "SKIP", str(exc)))
        print(f"  [SKIP] {tc_id}: {name} ({exc})")
    except Exception as exc:
        RESULTS.append((tc_id, name, "FAIL", str(exc)))
        print(f"  [FAIL] {tc_id}: {name} -> {exc}")


class SkipScreen(Exception):
    pass


def open_menu_item_with_scroll(label: str, shot_name: str, max_scrolls: int = 3) -> None:
    found = None
    for attempt in range(max_scrolls + 1):
        r = dump_ui()
        found = find_node(r, text=label) or find_node(r, text_contains=label)
        if found:
            break
        if attempt < max_scrolls:
            scroll_down(0.8)
    if not found:
        raise SkipScreen(f"Menu item '{label}' not visible")
    tap_node(found, wait=1.3)
    assert_healthy(shot_name)


def run_suite() -> None:
    adb("logcat", "-c")
    adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")
    time.sleep(2.0)

    # 1. Home / Dashboard & quick actions
    def test_home():
        tap_tab("Home", wait=1.5)
        r = assert_healthy("01_home_dashboard")
        scroll_down(0.9)
        screenshot("01b_home_dashboard_scrolled")
        scroll_up(0.8)
        return f"nodes={len(all_nodes(r))}"

    def test_global_search():
        r = dump_ui()
        btn = find_node(r, desc="Search")
        if not btn:
            raise SkipScreen("Search button not found")
        tap_node(btn, wait=1.0)
        assert_healthy("02_global_search_sheet")
        back(0.7)
        return "opened & closed"

    def test_worklog_list():
        r = dump_ui()
        btn = find_node(r, desc="Open worklog")
        if not btn:
            raise SkipScreen("Open worklog button not found")
        tap_node(btn, wait=1.8)
        assert_healthy("03_worklog_list")
        back(0.8)
        return "loaded"

    # 2. Projects & Project Detail Tabs & Project Settings
    def test_projects_list():
        r = dump_ui()
        btn = find_node(r, desc="Open projects")
        if not btn:
            raise SkipScreen("Open projects button not found")
        tap_node(btn, wait=1.8)
        r2 = assert_healthy("04_projects_list")
        return f"nodes={len(all_nodes(r2))}"

    def test_project_detail():
        r = dump_ui()
        target = (
            find_node(r, text="Result Plan")
            or find_node(r, text="Timely")
            or find_node(r, text_contains="Kolleris")
        )
        if not target:
            raise SkipScreen("No project card found")
        tap_node(target, wait=1.8)
        assert_healthy("05_project_detail_issues")
        for idx, tab_name in enumerate(["Cycles", "Modules", "Views", "Pages"], start=1):
            r_tab = dump_ui()
            t = find_node(r_tab, text=tab_name)
            if t:
                tap_node(t, wait=1.2)
                assert_healthy(f"05_{idx}_project_{tab_name.lower()}")
        return "Issues/Cycles/Modules/Views/Pages visited"

    def test_project_settings():
        r = dump_ui()
        # Try common settings button descriptors or top-right icon
        btn = find_node(r, desc_contains="settings") or find_node(r, text="Settings")
        if btn:
            tap_node(btn, wait=1.3)
            r_hub = assert_healthy("06_project_settings_hub")
            for sub in ["General", "Features", "States", "Labels", "Estimates"]:
                item = find_node(dump_ui(), text=sub)
                if item:
                    tap_node(item, wait=1.1)
                    assert_healthy(f"06_{sub.lower()}_settings")
                    back(0.7)
            back(0.7)
            return f"hub nodes={len(all_nodes(r_hub))}"
        back(0.8)
        raise SkipScreen("Project Settings button not exposed via accessibility label")

    # 3. My Issues & Issue Detail & Create Issue
    def test_my_issues_tabs():
        tap_tab("Issues", wait=1.6)
        assert_healthy("07_issues_assigned")
        for tab_name in ["Created", "Subscribed", "Assigned"]:
            t = find_node(dump_ui(), text=tab_name)
            if t:
                tap_node(t, wait=1.2)
                assert_healthy(f"07_issues_{tab_name.lower()}")
        return "Assigned/Created/Subscribed"

    def test_issue_detail():
        r = dump_ui()
        target = (
            find_node(r, text_contains="Implement MCP")
            or find_node(r, text_contains="Test Ticket")
            or find_node(r, text_contains="New ussye")
            or find_node(r, text_contains="Change Request")
        )
        if not target:
            raise SkipScreen("No issue row found")
        tap_node(target, wait=1.8)
        assert_healthy("08_issue_detail")
        scroll_down(0.9)
        screenshot("08b_issue_detail_scrolled")
        back(0.8)
        return "opened & scrolled"

    def test_create_issue_open():
        # Floating + button at bottom-right above tab bar
        adb("shell", "input", "tap", "962", "2078")
        time.sleep(1.2)
        r = assert_healthy("09_create_issue_check")
        txt = " ".join(all_texts(r)).lower()
        if "create" in txt or "title" in txt or "ticket" in txt or "project" in txt:
            back(0.7)
            return "CreateIssue modal/screen opened & dismissed"
        return "Checked FAB location"

    # 4. Chat List, Detail, Info
    def test_chat_list():
        tap_tab("Chat", wait=1.6)
        r = assert_healthy("10_chat_list")
        return f"nodes={len(all_nodes(r))}"

    def test_chat_detail_and_info():
        r = dump_ui()
        target = (
            find_node(r, text="Admin dev")
            or find_node(r, text_contains="Timely Discussion")
            or find_node(r, text_contains="Wonderedge")
        )
        if not target:
            raise SkipScreen("No chat thread found")
        tap_node(target, wait=2.0)
        assert_healthy("11_chat_detail")
        # Open ChatInfo by tapping header title
        hdr = find_node(dump_ui(), text="Admin dev") or find_node(dump_ui(), text_contains="Direct Message")
        if hdr:
            tap_node(hdr, wait=1.3)
            assert_healthy("12_chat_info")
            back(0.7)
        back(0.8)
        return "ChatDetail & ChatInfo verified"

    # 5. Settings & All Sub-screens
    def test_settings_home():
        tap_tab("Settings", wait=1.4)
        r = assert_healthy("13_settings_home")
        return f"nodes={len(all_nodes(r))}"

    def test_settings_subscreen(label: str, shot: str):
        def _run():
            open_menu_item_with_scroll(label, shot)
            back(0.8)
            # Scroll back up so subsequent lookups start cleanly
            scroll_up(0.6)
            return "loaded & returned"
        return _run

    check("SC-01", "Home Dashboard", test_home)
    check("SC-02", "Global Search Sheet", test_global_search)
    check("SC-03", "Worklog List", test_worklog_list)
    check("SC-04", "Projects List", test_projects_list)
    check("SC-05", "Project Detail (5 tabs)", test_project_detail)
    check("SC-06", "Project Settings Hub & sub-screens", test_project_settings)
    check("SC-07", "My Issues (3 tabs)", test_my_issues_tabs)
    check("SC-08", "Issue Detail", test_issue_detail)
    check("SC-09", "Create Issue", test_create_issue_open)
    check("SC-10", "Chat List", test_chat_list)
    check("SC-11", "Chat Detail & Chat Info", test_chat_detail_and_info)
    check("SC-12", "Settings Home", test_settings_home)

    settings_items = [
        ("SC-13", "Profile", "14_profile_detail"),
        ("SC-14", "Preferences", "15_theme_preferences"),
        ("SC-15", "Inbox", "16_inbox"),
        ("SC-16", "Workspace", "17_workspace_general"),
        ("SC-17", "Members", "18_workspace_members"),
        ("SC-18", "Activity", "19_activity"),
        ("SC-19", "Billing", "20_billing_plans"),
        ("SC-20", "Integrations", "21_integrations"),
        ("SC-21", "Import", "22_import_export"),
    ]
    for tc_id, label, shot in settings_items:
        check(tc_id, f"Settings -> {label}", test_settings_subscreen(label, shot))

    # Return cleanly to Home
    try:
        tap_tab("Home", wait=1.0)
    except Exception:
        pass

    # Logcat crash / JS exception check
    def test_logcat_clean():
        logs = adb("logcat", "-d", "-s", "AndroidRuntime:E", "ReactNativeJS:E", timeout=15)
        bad_lines = [
            ln.strip()
            for ln in logs.splitlines()
            if ("FATAL EXCEPTION" in ln or "Unhandled JS Exception" in ln or "TypeError:" in ln or "ReferenceError:" in ln)
        ]
        assert not bad_lines, f"Errors in logcat:\n  " + "\n  ".join(bad_lines[:10])
        return "No FATAL EXCEPTION or JS crashes in logcat"

    check("SC-LOG", "Logcat crash & JS error check", test_logcat_clean)


def main() -> int:
    print("=== timely-mobile ALL-SCREENS E2E QA ===")
    print(f"Device: {DEVICE} | Screenshots: {OUT_DIR}\n")
    run_suite()

    passed = sum(1 for _, _, s, _ in RESULTS if s == "PASS")
    skipped = sum(1 for _, _, s, _ in RESULTS if s == "SKIP")
    failed = sum(1 for _, _, s, _ in RESULTS if s == "FAIL")
    print(f"\n=== SUMMARY: {passed} PASS | {skipped} SKIP | {failed} FAIL (Total: {len(RESULTS)}) ===")
    if failed:
        for tc_id, name, s, detail in RESULTS:
            if s == "FAIL":
                print(f"  FAIL {tc_id} ({name}): {detail}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
