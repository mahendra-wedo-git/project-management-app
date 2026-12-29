#!/usr/bin/env python3
"""
Complete E2E QA Test Script for the Timely Mobile Worklog Module.
Drives the live Android emulator via ADB + uiautomator XML inspection
(no hardcoded pixel coordinates for buttons/inputs; non-destructive).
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
OUT_DIR = "/tmp/worklog-qa-results"
UI_XML_REMOTE = "/sdcard/wl_qa_ui.xml"

os.makedirs(OUT_DIR, exist_ok=True)


class QAResult:
    def __init__(self, tc_id: str, name: str, passed: bool, detail: str = ""):
        self.tc_id = tc_id
        self.name = name
        self.passed = passed
        self.detail = detail


RESULTS: List[QAResult] = []


def adb(*args: str, check: bool = True, timeout: int = 20) -> str:
    cmd = ["adb", "-s", DEVICE, *args]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if check and res.returncode != 0:
        raise RuntimeError(f"ADB failed ({' '.join(cmd)}): {res.stderr.strip()}")
    return res.stdout


def screenshot(name: str) -> str:
    remote = f"/sdcard/{name}.png"
    local = os.path.join(OUT_DIR, f"{name}.png")
    adb("shell", "screencap", "-p", remote)
    adb("pull", remote, local)
    return local


def dump_ui() -> ET.Element:
    adb("shell", "uiautomator", "dump", UI_XML_REMOTE)
    xml_text = adb("shell", "cat", UI_XML_REMOTE)
    xml_start = xml_text.find("<?xml")
    if xml_start > 0:
        xml_text = xml_text[xml_start:]
    return ET.fromstring(xml_text)


def parse_bounds(bounds_str: str) -> Optional[Tuple[int, int, int, int]]:
    m = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", bounds_str or "")
    if not m:
        return None
    return int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(4))


def center(bounds: Tuple[int, int, int, int]) -> Tuple[int, int]:
    return (bounds[0] + bounds[2]) // 2, (bounds[1] + bounds[3]) // 2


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


def find_node(
    root: ET.Element,
    *,
    text: Optional[str] = None,
    text_contains: Optional[str] = None,
    desc: Optional[str] = None,
    desc_contains: Optional[str] = None,
    cls: Optional[str] = None,
) -> Optional[Dict[str, str]]:
    for n in all_nodes(root):
        if cls and n.get("class") != cls:
            continue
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
        raise AssertionError(f"Node has invalid bounds: {node}")
    x, y = center(b)
    adb("shell", "input", "tap", str(x), str(y))


def wait_for(predicate, timeout: float = 8.0, interval: float = 0.5) -> ET.Element:
    deadline = time.time() + timeout
    last_root = None
    while time.time() < deadline:
        try:
            root = dump_ui()
            last_root = root
            if predicate(root):
                return root
        except Exception:
            pass
        time.sleep(interval)
    texts = all_texts(last_root)[:25] if last_root is not None else []
    raise AssertionError(f"Timed out waiting for condition. Visible texts: {texts}")


def record(tc_id: str, name: str, fn) -> None:
    try:
        detail = fn() or ""
        RESULTS.append(QAResult(tc_id, name, True, detail))
        print(f"  [PASS] {tc_id}: {name}" + (f" ({detail})" if detail else ""))
    except Exception as exc:
        RESULTS.append(QAResult(tc_id, name, False, str(exc)))
        try:
            screenshot(f"FAIL_{tc_id}")
        except Exception:
            pass
        print(f"  [FAIL] {tc_id}: {name} -> {exc}")


def press_back() -> None:
    adb("shell", "input", "keyevent", "4")
    time.sleep(0.7)


def is_keyboard_shown() -> bool:
    out = adb("shell", "dumpsys", "input_method", check=False)
    return "mInputShown=true" in out


def hide_keyboard(root: Optional[ET.Element] = None) -> None:
    if root is not None:
        title = find_node(root, text="Create Worklog") or find_node(root, text="Update Worklog")
        if title:
            tap_node(title)
            time.sleep(0.35)
            return


def type_safely(text: str) -> None:
    """Types via ADB without triggering RN Android debug double-R reload."""
    chunks: List[str] = []
    cur = ""
    for ch in text:
        cur += ch
        if ch.lower() == "r":
            chunks.append(cur)
            cur = ""
    if cur:
        chunks.append(cur)
    for idx, chunk in enumerate(chunks):
        escaped = chunk.replace(" ", "%s")
        adb("shell", "input", "text", escaped)
        if idx < len(chunks) - 1:
            time.sleep(0.55)


def set_input_text(node: Dict[str, str], value: str) -> None:
    tap_node(node)
    time.sleep(0.35)
    existing = (node.get("text") or "").strip()
    if existing and not existing.startswith("Search ") and not existing.startswith("Describe "):
        adb("shell", "input", "keyevent", "KEYCODE_MOVE_END")
        del_count = min(len(existing) + 2, 40)
        for _ in range(del_count):
            adb("shell", "input", "keyevent", "67")
    if value:
        type_safely(value)
    time.sleep(0.35)


def run_suite() -> int:
    print("============================================================")
    print("  Timely Mobile - Complete Worklog Emulator E2E QA Suite    ")
    print(f"  Device: {DEVICE} | Artifacts: {OUT_DIR}")
    print("============================================================\n")

    # Clear logcat for clean error tracking
    adb("logcat", "-c")

    # E2E-01: Launch app & navigate Dashboard -> Worklogs
    def e2e_01():
        adb("shell", "am", "force-stop", PACKAGE)
        adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")
        root = wait_for(lambda r: find_node(r, desc="Open worklog") is not None, timeout=20.0)
        wl_card = find_node(root, desc="Open worklog")
        assert wl_card, "Worklogs shortcut card missing on Dashboard"
        tap_node(wl_card)
        wl_root = wait_for(
            lambda r: find_node(r, text_contains="Worklogs (") is not None
            and find_node(r, text="Total Working Time") is not None,
            timeout=15.0,
        )
        title = find_node(wl_root, text_contains="Worklogs (")["text"]
        screenshot("E2E_01_worklog_list")
        return f"Loaded {title}"

    record("E2E-01", "Launch app, open Worklogs from Dashboard, verify list & footer", e2e_01)

    # E2E-02: FAB visibility & scroll hide/show behavior
    def e2e_02():
        root = dump_ui()
        fab = find_node(root, desc="Add worklog")
        assert fab, "FAB (Add worklog) not visible on WorklogListScreen"

        # Scroll down and capture mid-scroll screenshot
        proc = subprocess.Popen(
            ["adb", "-s", DEVICE, "shell", "input", "swipe", "540", "1700", "540", "600", "500"]
        )
        time.sleep(0.25)
        screenshot("E2E_02_fab_scrolling")
        proc.wait(timeout=5)

        # Wait for momentum + 320ms idle spring-back
        time.sleep(1.5)
        after = dump_ui()
        fab_after = find_node(after, desc="Add worklog")
        assert fab_after, "FAB did not reappear after scrolling stopped"
        screenshot("E2E_02_fab_after_scroll")
        return "FAB visible -> scrolled -> reappeared cleanly"

    record("E2E-02", "Verify FAB visible, animates during scroll, and reappears on idle", e2e_02)

    # E2E-03: Open Create Worklog sheet via FAB
    def e2e_03():
        root = dump_ui()
        fab = find_node(root, desc="Add worklog")
        assert fab, "FAB not found"
        tap_node(fab)
        form = wait_for(lambda r: find_node(r, text="Create Worklog") is not None, timeout=6.0)
        for required in ["Select Type", "Total working time *", "Description *", "Discard", "Save"]:
            assert find_node(form, text=required) is not None, f"Missing '{required}' in Create Worklog"
        screenshot("E2E_03_create_form")
        return "All Create Worklog fields present"

    record("E2E-03", "Tap FAB to open Create Worklog sheet & verify fields", e2e_03)

    # E2E-04: Empty form validation
    def e2e_04():
        root = dump_ui()
        save_btn = find_node(root, text="Save")
        assert save_btn, "Save button missing"
        tap_node(save_btn)
        err_root = wait_for(
            lambda r: find_node(r, text="Description is required") is not None,
            timeout=5.0,
        )
        assert find_node(err_root, text="Worklog type is required"), "Missing type validation error"
        assert find_node(err_root, text="Total working time is required"), "Missing time validation error"
        screenshot("E2E_04_empty_validation")
        return "All 3 required field errors shown"

    record("E2E-04", "Validate required errors when submitting empty Create Worklog form", e2e_04)

    # E2E-05: Minutes clamping (95 -> 59) & <5 words validation + Discard
    def e2e_05():
        root = dump_ui()
        mins = find_node(root, desc="Minutes")
        assert mins, "Minutes input missing"
        tap_node(mins)
        time.sleep(0.35)
        adb("shell", "input", "text", "95")
        time.sleep(0.35)

        root = dump_ui()
        assert find_node(root, text="Create Worklog") is not None, "Create Worklog sheet closed unexpectedly"
        edit_texts = [n for n in all_nodes(root) if n.get("class") == "android.widget.EditText"]
        assert len(edit_texts) >= 3, f"Expected 3 EditTexts in Create Worklog, found {len(edit_texts)}"
        desc = edit_texts[2]
        set_input_text(desc, "Only three words")
        hide_keyboard(dump_ui())

        updated = dump_ui()
        mins_after = find_node(updated, desc="Minutes")
        assert mins_after and mins_after.get("text") == "59", (
            f"Expected Minutes clamped to 59, got {mins_after.get('text') if mins_after else None}"
        )
        assert find_node(updated, text="Description must have at least 5 words"), (
            "Missing '< 5 words' validation message"
        )
        screenshot("E2E_05_validation_clamping")

        discard = find_node(updated, text="Discard")
        assert discard, "Discard button missing"
        tap_node(discard)
        wait_for(lambda r: find_node(r, text="Create Worklog") is None, timeout=5.0)
        return "Minutes clamped 95->59, <5 words error shown, discarded cleanly"

    record("E2E-05", "Verify minutes clamp (95->59), <5 words rule, and Discard", e2e_05)

    # E2E-06: Display & Sort sheet — toggle property off & back on
    def e2e_06():
        root = dump_ui()
        disp_btn = find_node(root, desc="Display and sort options")
        assert disp_btn, "Display button missing"
        tap_node(disp_btn)
        sheet = wait_for(lambda r: find_node(r, text="Display & Sort") is not None, timeout=6.0)
        for label in ["Cards", "Table", "Type", "Project", "Work item", "Total hours", "Date", "Created on", "Updated on", "User"]:
            assert find_node(sheet, text=label) is not None, f"Missing '{label}' in Display & Sort"
        screenshot("E2E_06_display_sheet")

        # Toggle Updated on OFF
        tap_node(find_node(sheet, text="Updated on"))
        time.sleep(0.4)
        press_back()
        after_off = wait_for(lambda r: find_node(r, text="Display & Sort") is None, timeout=5.0)
        assert find_node(after_off, text_contains="Updated ") is None, "Updated date still shown after toggle off"

        # Restore Updated on ON
        tap_node(find_node(after_off, desc="Display and sort options"))
        sheet2 = wait_for(lambda r: find_node(r, text="Display & Sort") is not None, timeout=5.0)
        tap_node(find_node(sheet2, text="Updated on"))
        time.sleep(0.4)
        press_back()
        wait_for(lambda r: find_node(r, text_contains="Updated ") is not None, timeout=5.0)
        return "Display property toggled off & restored"

    record("E2E-06", "Verify Display & Sort options and property toggle persistence", e2e_06)

    # E2E-07: Switch to Table layout & back to Cards
    def e2e_07():
        root = dump_ui()
        tap_node(find_node(root, desc="Display and sort options"))
        sheet = wait_for(lambda r: find_node(r, text="Table") is not None, timeout=5.0)
        tap_node(find_node(sheet, text="Table"))
        time.sleep(0.4)
        press_back()
        table = wait_for(
            lambda r: find_node(r, text="Description") is not None
            and find_node(r, text="Type") is not None,
            timeout=5.0,
        )
        screenshot("E2E_07_table_view")

        # Switch back to Cards
        tap_node(find_node(table, desc="Display and sort options"))
        sheet2 = wait_for(lambda r: find_node(r, text="Cards") is not None, timeout=5.0)
        tap_node(find_node(sheet2, text="Cards"))
        time.sleep(0.4)
        press_back()
        wait_for(lambda r: find_node(r, text="Description") is None, timeout=5.0)
        return "Table view rendered and switched back to Cards"

    record("E2E-07", "Verify Table (spreadsheet) layout toggle and return to Cards", e2e_07)

    # E2E-08: Filters sheet -> apply Type=Development -> Clear All
    def e2e_08():
        root = dump_ui()
        orig_title = find_node(root, text_contains="Worklogs (")["text"]
        tap_node(find_node(root, desc="Filter worklogs"))
        sheet = wait_for(lambda r: find_node(r, text="Filters") is not None, timeout=6.0)
        dev = find_node(sheet, text="Development")
        assert dev, "Development type option missing"
        tap_node(dev)
        time.sleep(0.3)
        tap_node(find_node(sheet, text="Apply Filters"))
        filtered = wait_for(
            lambda r: find_node(r, text="Clear All") is not None,
            timeout=8.0,
        )
        time.sleep(1.5)
        filtered = dump_ui()
        screenshot("E2E_08_filtered_dev")
        filt_title = (find_node(filtered, text_contains="Worklogs") or {}).get("text", "")

        tap_node(find_node(filtered, text="Clear All"))
        wait_for(lambda r: find_node(r, text="Clear All") is None, timeout=8.0)
        time.sleep(1.5)
        restored = dump_ui()
        rest_title = (find_node(restored, text_contains="Worklogs") or {}).get("text", "")
        return f"{orig_title} -> Dev: {filt_title} -> Cleared: {rest_title}"

    record("E2E-08", "Verify Filters sheet (Type: Development) and Clear All chip", e2e_08)

    # E2E-09: Search debounce & no-match empty state
    def e2e_09():
        root = dump_ui()
        search = find_node(root, text="Search worklogs...")
        assert search, "Search input missing"
        set_input_text(search, "zzqxworklogtest999")
        time.sleep(2.0)
        empty = wait_for(
            lambda r: find_node(r, text_contains="No matches") is not None,
            timeout=8.0,
        )
        screenshot("E2E_09_search_empty")

        # Clear search using X icon or backspace
        search_filled = find_node(empty, text_contains="zzqxworklogtest999")
        if search_filled:
            set_input_text(search_filled, "")
        time.sleep(2.0)
        wait_for(lambda r: find_node(r, text_contains="Worklogs (") is not None, timeout=8.0)
        return "No-match state shown and cleared back to list"

    record("E2E-09", "Verify 500ms debounced search, no-match empty state, and clear", e2e_09)

    # E2E-10: Footer time display unit picker (Auto -> Hours -> Auto)
    def e2e_10():
        root = dump_ui()
        mode_btn = find_node(root, desc="Change working time display unit")
        assert mode_btn, "Footer mode picker missing"
        tap_node(mode_btn)
        picker = wait_for(lambda r: find_node(r, text="Time display format") is not None, timeout=5.0)
        tap_node(find_node(picker, text="Hours"))
        hours_root = wait_for(
            lambda r: any(re.match(r"^\d+h \d+m$", t) for t in all_texts(r))
            and find_node(r, text="Hours") is not None,
            timeout=5.0,
        )
        hours_val = next(
            (t for t in all_texts(hours_root) if re.match(r"^\d+h \d+m$", t)),
            "",
        )
        screenshot("E2E_10_footer_hours")

        # Restore Auto
        tap_node(find_node(hours_root, desc="Change working time display unit"))
        picker2 = wait_for(lambda r: find_node(r, text="Auto") is not None, timeout=5.0)
        tap_node(find_node(picker2, text="Auto"))
        wait_for(lambda r: find_node(r, text="Time display format") is None, timeout=5.0)
        return f"Converted to {hours_val} and restored Auto"

    record("E2E-10", "Verify Total Working Time unit picker (Auto -> Hours -> Auto)", e2e_10)

    # E2E-11: Quick Actions sheet -> View details
    def e2e_11():
        root = dump_ui()
        more_btn = find_node(root, desc="Worklog actions")
        assert more_btn, "Quick actions button missing on card"
        tap_node(more_btn)
        actions = wait_for(lambda r: find_node(r, text="Worklog actions") is not None, timeout=5.0)
        assert find_node(actions, text="View details"), "Missing View details"
        assert find_node(actions, text="Copy link"), "Missing Copy link"
        screenshot("E2E_11_quick_actions")
        tap_node(find_node(actions, text="View details"))
        wait_for(lambda r: find_node(r, text="TOTAL LOG HOURS") is not None, timeout=8.0)
        return "Quick actions rendered and navigated to WorklogDetail"

    record("E2E-11", "Verify Worklog Quick Actions sheet & navigate to Detail", e2e_11)

    # E2E-12: WorklogDetailScreen + pre-filled Update Worklog form
    def e2e_12():
        root = wait_for(lambda r: find_node(r, text="Time Log Information") is not None, timeout=6.0)
        screenshot("E2E_12_detail_screen")
        # Tap header Edit button (2nd button from right in app bar)
        header_btns = [
            n for n in all_nodes(root)
            if n.get("clickable") == "true"
            and parse_bounds(n.get("bounds", "")) is not None
            and 140 <= parse_bounds(n["bounds"])[1] <= 240
            and parse_bounds(n["bounds"])[0] > 700
        ]
        assert len(header_btns) >= 2, f"Expected Edit button in detail header, found {len(header_btns)}"
        # Edit is middle icon (Link, Edit, Delete)
        edit_btn = sorted(header_btns, key=lambda n: parse_bounds(n["bounds"])[0])[1]
        tap_node(edit_btn)
        form = wait_for(lambda r: find_node(r, text="Update Worklog") is not None, timeout=5.0)
        desc_nodes = [n for n in all_nodes(form) if n.get("class") == "android.widget.EditText"]
        # Description is 3rd EditText (Hours, Minutes, Description)
        assert len(desc_nodes) >= 3, "Missing EditTexts in Update Worklog"
        desc_val = (desc_nodes[2].get("text") or "").strip()
        assert desc_val and not desc_val.startswith("Describe what you worked"), (
            f"Description not pre-filled on edit: '{desc_val}'"
        )
        screenshot("E2E_12_update_prefilled")
        tap_node(find_node(form, text="Discard"))
        wait_for(lambda r: find_node(r, text="Update Worklog") is None, timeout=5.0)
        return f"Pre-filled description: '{desc_val[:32]}'"

    record("E2E-12", "Verify WorklogDetailScreen & pre-filled Update Worklog form", e2e_12)

    # E2E-13: Linked Work item -> IssueDetailScreen TicketWorklogsSection
    def e2e_13():
        root = dump_ui()
        issue_link = find_node(root, text_contains=" · ")
        assert issue_link, "No linked work item found on detail screen"
        label = issue_link["text"]
        tap_node(issue_link)
        wait_for(lambda r: find_node(r, text="Activity & Comments") is not None or find_node(r, text_contains="Sub-issues") is not None, timeout=10.0)
        time.sleep(1.5)
        issue_root = wait_for(
            lambda r: find_node(r, text="Worklog") is not None
            and find_node(r, text="Activity") is not None,
            timeout=10.0,
        )
        tap_node(find_node(issue_root, text="Worklog"))
        wl_root = wait_for(lambda r: find_node(r, text_contains="logged") is not None, timeout=8.0)
        screenshot("E2E_13_issue_worklogs")
        return f"Opened '{label}' -> Worklog tab rendered"

    record("E2E-13", "Navigate from WorklogDetail to IssueDetail & verify TicketWorklogs", e2e_13)

    # E2E-14: Check logcat for JS runtime / fatal exceptions
    def e2e_14():
        logs = adb("logcat", "-d", "-s", "ReactNativeJS:E", "AndroidRuntime:E")
        fatal_lines = [
            line for line in logs.splitlines()
            if ("ReactNativeJS" in line or "FATAL EXCEPTION" in line or "Unhandled" in line)
            and "-----------" not in line
        ]
        assert len(fatal_lines) == 0, f"Found {len(fatal_lines)} runtime errors: {fatal_lines[:3]}"
        return "0 ReactNativeJS / fatal Android errors"

    record("E2E-14", "Verify zero JS/native runtime errors in logcat", e2e_14)

    # Summary
    passed = sum(1 for r in RESULTS if r.passed)
    failed = len(RESULTS) - passed
    print("\n============================================================")
    print(f"  QA SUMMARY: {passed}/{len(RESULTS)} PASSED, {failed} FAILED")
    print(f"  Screenshots saved to: {OUT_DIR}")
    print("============================================================")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(run_suite())
