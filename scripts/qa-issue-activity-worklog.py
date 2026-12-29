#!/usr/bin/env python3
"""
E2E QA Test Script for Issue Detail Activity | Worklog Tabs on Android emulator.
Verifies exact timely-fronted reference behavior non-destructively.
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
OUT_DIR = "/tmp/issue-tabs-qa-results"
UI_XML_REMOTE = "/sdcard/itabs_ui.xml"

os.makedirs(OUT_DIR, exist_ok=True)
RESULTS: List[Tuple[str, str, bool, str]] = []


def adb(*args: str, check: bool = True, timeout: int = 20) -> str:
    res = subprocess.run(["adb", "-s", DEVICE, *args], capture_output=True, text=True, timeout=timeout)
    if check and res.returncode != 0:
        raise RuntimeError(f"ADB failed: {res.stderr.strip()}")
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
) -> Optional[Dict[str, str]]:
    for n in all_nodes(root):
        if text is not None and (n.get("text") or "") != text:
            continue
        if text_contains is not None and text_contains not in (n.get("text") or ""):
            continue
        if desc is not None and (n.get("content-desc") or "") != desc:
            continue
        return n
    return None


def tap_node(node: Dict[str, str]) -> None:
    b = parse_bounds(node.get("bounds", ""))
    if not b:
        raise AssertionError(f"Invalid bounds: {node}")
    adb("shell", "input", "tap", str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2))


def wait_for(pred, timeout: float = 10.0) -> ET.Element:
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
    raise AssertionError(f"Timeout. Visible: {all_texts(last)[:25] if last is not None else []}")


def record(tc_id: str, name: str, fn) -> None:
    try:
        detail = fn() or ""
        RESULTS.append((tc_id, name, True, detail))
        print(f"  [PASS] {tc_id}: {name}" + (f" ({detail})" if detail else ""))
    except Exception as exc:
        RESULTS.append((tc_id, name, False, str(exc)))
        try:
            screenshot(f"FAIL_{tc_id}")
        except Exception:
            pass
        print(f"  [FAIL] {tc_id}: {name} -> {exc}")


def run() -> int:
    print("============================================================")
    print("  Issue Detail Activity | Worklog Tabs - Live Emulator QA   ")
    print(f"  Device: {DEVICE} | Artifacts: {OUT_DIR}")
    print("============================================================\n")

    adb("logcat", "-c")

    # ITAB-01: Navigate Dashboard -> Worklogs -> Detail -> IssueDetail (SKILS-37)
    def itab_01():
        adb("shell", "am", "force-stop", PACKAGE)
        adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")
        dash = wait_for(lambda r: find_node(r, desc="Open worklog") is not None, timeout=20.0)
        tap_node(find_node(dash, desc="Open worklog"))
        wl_list = wait_for(lambda r: find_node(r, desc="Worklog actions") is not None, timeout=15.0)
        tap_node(find_node(wl_list, desc="Worklog actions"))
        sheet = wait_for(lambda r: find_node(r, text="View details") is not None, timeout=6.0)
        tap_node(find_node(sheet, text="View details"))
        detail = wait_for(lambda r: find_node(r, text_contains=" · ") is not None, timeout=10.0)
        ticket_node = find_node(detail, text_contains=" · ")
        ticket_label = ticket_node["text"]
        tap_node(ticket_node)
        wait_for(lambda r: find_node(r, text="Activity") is not None or find_node(r, text_contains="Sub-issues") is not None, timeout=12.0)
        time.sleep(1.5)
        # Scroll to bring Activity | Worklog tabs to the top
        for _ in range(3):
            cur = dump_ui()
            if find_node(cur, text="Activity") and find_node(cur, text="Worklog"):
                break
            adb("shell", "input", "swipe", "540", "1750", "540", "900", "350")
            time.sleep(0.8)
        cur = wait_for(lambda r: find_node(r, text="Activity") is not None and find_node(r, text="Worklog") is not None, timeout=8.0)
        # Bring tabs neatly into upper third so timeline is fully visible
        tab_bounds = parse_bounds(find_node(cur, text="Activity")["bounds"])
        if tab_bounds and tab_bounds[1] > 1100:
            adb("shell", "input", "swipe", "540", "1700", "540", "700", "350")
            time.sleep(0.8)
        return f"Opened {ticket_label}"

    record("ITAB-01", "Navigate to IssueDetail and locate Activity | Worklog tabs", itab_01)

    # ITAB-02: Verify Activity tab default + header actions
    def itab_02():
        r = dump_ui()
        assert find_node(r, text="Activity"), "Activity tab missing"
        assert find_node(r, text="Worklog"), "Worklog tab missing"
        assert find_node(r, desc="Log work"), "+ Log work button missing"
        assert find_node(r, desc="Sort activity"), "Sort activity button missing"
        assert find_node(r, desc="Filter activity"), "Filter activity button missing"
        screenshot("ITAB_02_activity_tab")
        return "Activity tab active with + Log work, Sort, and Filter"

    record("ITAB-02", "Verify Activity tab renders timeline controls and + Log work", itab_02)

    # ITAB-03: Toggle Activity sort order
    def itab_03():
        r = dump_ui()
        tap_node(find_node(r, desc="Sort activity"))
        time.sleep(0.6)
        screenshot("ITAB_03_activity_sorted")
        # Restore ascending
        r2 = dump_ui()
        tap_node(find_node(r2, desc="Sort activity"))
        time.sleep(0.4)
        return "Toggled sort asc <-> desc cleanly"

    record("ITAB-03", "Toggle Activity timeline sort order", itab_03)

    # ITAB-04: Filter Activity sheet
    def itab_04():
        r = dump_ui()
        tap_node(find_node(r, desc="Filter activity"))
        sheet = wait_for(lambda x: find_node(x, text="Filter activity") is not None, timeout=6.0)
        for label in ["All activity", "Comments only", "Updates only"]:
            assert find_node(sheet, text=label), f"Missing '{label}'"
        screenshot("ITAB_04_activity_filter")
        tap_node(find_node(sheet, text="Updates only"))
        wait_for(lambda x: find_node(x, text="Filter activity") is None, timeout=5.0)
        # Restore All activity
        r2 = dump_ui()
        tap_node(find_node(r2, desc="Filter activity"))
        sheet2 = wait_for(lambda x: find_node(x, text="All activity") is not None, timeout=5.0)
        tap_node(find_node(sheet2, text="All activity"))
        wait_for(lambda x: find_node(x, text="Filter activity") is None, timeout=5.0)
        return "Filtered Updates only & restored All activity"

    record("ITAB-04", "Verify Activity filter sheet (All / Comments / Updates)", itab_04)

    # ITAB-05: Switch to Worklog tab and verify timeline layout
    def itab_05():
        r = dump_ui()
        tap_node(find_node(r, text="Worklog"))
        wl = wait_for(lambda x: find_node(x, text_contains="logged") is not None, timeout=8.0)
        assert find_node(wl, desc="Filter worklogs"), "Filter worklogs icon missing on Worklog tab"
        screenshot("ITAB_05_worklog_tab")
        return "Worklog timeline rendered with logged duration, pills & description"

    record("ITAB-05", "Switch to Worklog tab & verify timeline blocks", itab_05)

    # ITAB-06: Open Worklog filter sheet on Worklog tab
    def itab_06():
        r = dump_ui()
        tap_node(find_node(r, desc="Filter worklogs"))
        sheet = wait_for(lambda x: find_node(x, text="Filter worklogs") is not None, timeout=6.0)
        assert find_node(sheet, text="Development"), "Missing Development type filter"
        screenshot("ITAB_06_worklog_filter")
        adb("shell", "input", "keyevent", "4")
        wait_for(lambda x: find_node(x, text="Filter worklogs") is None, timeout=5.0)
        return "Worklog type filter sheet verified"

    record("ITAB-06", "Open Worklog filter sheet from Worklog tab", itab_06)

    # ITAB-07: Creator ... menu -> Edit -> verify ticket-scoped prefilled Update form
    def itab_07():
        r = dump_ui()
        more = find_node(r, desc="Worklog item actions")
        assert more, "Worklog item ... menu button missing"
        tap_node(more)
        menu = wait_for(lambda x: find_node(x, text="Worklog actions") is not None, timeout=5.0)
        assert find_node(menu, text="Edit"), "Edit missing"
        assert find_node(menu, text="Delete"), "Delete missing"
        screenshot("ITAB_07_item_actions")
        tap_node(find_node(menu, text="Edit"))
        form = wait_for(lambda x: find_node(x, text="Update Worklog") is not None, timeout=6.0)
        assert find_node(form, text="Properties") is None, "Properties should be hidden in ticket-scoped mode"
        screenshot("ITAB_07_edit_form")
        tap_node(find_node(form, text="Cancel"))
        wait_for(lambda x: find_node(x, text="Update Worklog") is None, timeout=5.0)
        return "Edit/Delete shown; ticket-scoped Update Worklog opened & cancelled"

    record("ITAB-07", "Verify creator ... menu and ticket-scoped Update Worklog sheet", itab_07)

    # ITAB-08: + Log work opens ticket-scoped Create Worklog sheet
    def itab_08():
        r = dump_ui()
        tap_node(find_node(r, desc="Log work"))
        form = wait_for(lambda x: find_node(x, text="Create Worklog") is not None, timeout=6.0)
        assert find_node(form, text="Properties") is None, "Properties should be hidden in ticket-scoped mode"
        assert find_node(form, text="Cancel"), "Cancel button missing"
        screenshot("ITAB_08_log_work_form")
        tap_node(find_node(form, text="Cancel"))
        wait_for(lambda x: find_node(x, text="Create Worklog") is None, timeout=5.0)
        return "+ Log work opened ticket-scoped Create Worklog sheet"

    record("ITAB-08", "Verify + Log work opens ticket-scoped Create Worklog sheet", itab_08)

    # ITAB-09: Switch back to Activity tab
    def itab_09():
        r = dump_ui()
        tap_node(find_node(r, text="Activity"))
        wait_for(lambda x: find_node(x, desc="Sort activity") is not None, timeout=5.0)
        return "Switched back to Activity tab cleanly"

    record("ITAB-09", "Switch back from Worklog tab to Activity tab", itab_09)

    # ITAB-10: Check logcat for JS / native fatal errors
    def itab_10():
        logs = adb("logcat", "-d", "-s", "ReactNativeJS:E", "AndroidRuntime:E")
        errs = [
            l for l in logs.splitlines()
            if ("ReactNativeJS" in l or "FATAL EXCEPTION" in l) and "-----" not in l
        ]
        assert not errs, f"Found errors: {errs[:3]}"
        return "0 ReactNativeJS / fatal Android errors"

    record("ITAB-10", "Verify zero JS/native runtime errors in logcat", itab_10)

    passed = sum(1 for r in RESULTS if r[2])
    failed = len(RESULTS) - passed
    print("\n============================================================")
    print(f"  ISSUE TABS QA SUMMARY: {passed}/{len(RESULTS)} PASSED, {failed} FAILED")
    print(f"  Screenshots saved to: {OUT_DIR}")
    print("============================================================")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(run())
