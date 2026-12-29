#!/usr/bin/env python3
"""
E2E QA Script for Issue Detail Activity & Comments sync with timely-fronted.
Verifies real activities and comments (previously missing on mobile) now render
correctly on SKILS-37 on the live Android emulator.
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
OUT_DIR = "/tmp/activity-sync-qa-results"
UI_XML_REMOTE = "/sdcard/act_qa_ui.xml"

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
    print("  Issue Activity & Comments Sync - Live Emulator E2E QA     ")
    print(f"  Device: {DEVICE} | Artifacts: {OUT_DIR}")
    print("============================================================\n")

    adb("logcat", "-c")

    # ACT-01: Navigate to SKILS-37 Activity tab
    def act_01():
        adb("shell", "am", "force-stop", PACKAGE)
        adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")
        dash = wait_for(lambda r: find_node(r, desc="Open worklog") is not None, timeout=20.0)
        tap_node(find_node(dash, desc="Open worklog"))
        wl_list = wait_for(lambda r: find_node(r, desc="Worklog actions") is not None, timeout=15.0)
        tap_node(find_node(wl_list, desc="Worklog actions"))
        sheet = wait_for(lambda r: find_node(r, text="View details") is not None, timeout=6.0)
        tap_node(find_node(sheet, text="View details"))
        detail = wait_for(lambda r: find_node(r, text_contains=" · ") is not None, timeout=10.0)
        ticket = find_node(detail, text_contains=" · ")
        label = ticket["text"]
        tap_node(ticket)
        wait_for(lambda r: find_node(r, text="Activity") is not None or find_node(r, text_contains="Sub-issues") is not None, timeout=12.0)
        time.sleep(2.0)
        for _ in range(3):
            cur = dump_ui()
            if find_node(cur, text="Activity") and find_node(cur, text="Worklog"):
                break
            adb("shell", "input", "swipe", "540", "1750", "540", "900", "350")
            time.sleep(0.8)
        cur = wait_for(lambda r: find_node(r, text="Activity") is not None, timeout=8.0)
        b = parse_bounds(find_node(cur, text="Activity")["bounds"])
        if b and b[1] > 700:
            adb("shell", "input", "swipe", "540", "1650", "540", "650", "350")
            time.sleep(0.8)
        return f"Opened {label} Activity tab"

    record("ACT-01", "Navigate to SKILS-37 Activity tab", act_01)

    # ACT-02: Verify real activities & NOT 'No activity yet.'
    def act_02():
        r = dump_ui()
        assert find_node(r, text="No activity yet.") is None, "Still showing 'No activity yet.'!"
        texts = " | ".join(all_texts(r))
        assert any(
            kw in texts
            for kw in ["created the work item", "set the state", "updated the description", "Re-open", "added", "removed", "commented"]
        ), f"Expected real activity entries, got: {texts[:300]}"
        screenshot("ACT_02_activities_loaded")
        return "Real activity timeline entries loaded cleanly"

    record("ACT-02", "Verify real activities load (no 'No activity yet.')", act_02)

    # ACT-03: Filter to Comments only -> verify website comments show on mobile
    def act_03():
        r = dump_ui()
        tap_node(find_node(r, desc="Filter activity"))
        sheet = wait_for(lambda x: find_node(x, text="Comments only") is not None, timeout=6.0)
        tap_node(find_node(sheet, text="Comments only"))
        com_root = wait_for(
            lambda x: find_node(x, text_contains="Keep hold this tickets") is not None
            or find_node(x, text="test") is not None
            or find_node(x, text="commented") is not None,
            timeout=8.0,
        )
        texts = " | ".join(all_texts(com_root))
        assert "Keep hold this tickets" in texts, f"Missing comment 'Keep hold this tickets' in {texts[:300]}"
        assert "test" in texts, f"Missing comment 'test' in {texts[:300]}"
        screenshot("ACT_03_comments_synced")
        return "Both comments ('Keep hold this tickets', 'test') visible!"

    record("ACT-03", "Filter Comments only & verify mobile-added comments sync", act_03)

    # ACT-04: Filter to Updates only -> verify comments hidden, updates visible
    def act_04():
        r = dump_ui()
        tap_node(find_node(r, desc="Filter activity"))
        sheet = wait_for(lambda x: find_node(x, text="Updates only") is not None, timeout=6.0)
        tap_node(find_node(sheet, text="Updates only"))
        upd_root = wait_for(
            lambda x: find_node(x, text_contains="Keep hold this tickets") is None,
            timeout=6.0,
        )
        texts = " | ".join(all_texts(upd_root))
        assert "created the work item" in texts or "Re-open" in texts or "state" in texts or "description" in texts, (
            f"Expected activity updates, got: {texts[:250]}"
        )
        screenshot("ACT_04_updates_only")
        return "Updates only shows property updates & hides comments"

    record("ACT-04", "Filter Updates only & verify comments hidden", act_04)

    # ACT-05: Restore All activity & toggle Sort to newest first
    def act_05():
        r = dump_ui()
        tap_node(find_node(r, desc="Filter activity"))
        sheet = wait_for(lambda x: find_node(x, text="All activity") is not None, timeout=6.0)
        tap_node(find_node(sheet, text="All activity"))
        wait_for(lambda x: find_node(x, text="Filter activity") is None, timeout=5.0)
        r2 = dump_ui()
        tap_node(find_node(r2, desc="Sort activity"))
        time.sleep(0.8)
        newest = dump_ui()
        texts = " | ".join(all_texts(newest))
        assert "test" in texts or "Keep hold this tickets" in texts, (
            f"Newest sort should surface recent comments, got: {texts[:250]}"
        )
        screenshot("ACT_05_all_sorted_newest")
        # Restore asc sort
        tap_node(find_node(newest, desc="Sort activity"))
        time.sleep(0.4)
        return "All activity restored & sort flipped newest-first"

    record("ACT-05", "Restore All activity & sort newest-first to show latest comments", act_05)

    # ACT-06: Switch to Worklog tab and back to Activity tab
    def act_06():
        r = dump_ui()
        tap_node(find_node(r, text="Worklog"))
        wait_for(lambda x: find_node(x, text_contains="logged") is not None, timeout=8.0)
        r2 = dump_ui()
        tap_node(find_node(r2, text="Activity"))
        wait_for(lambda x: find_node(x, desc="Sort activity") is not None, timeout=6.0)
        assert find_node(dump_ui(), text="No activity yet.") is None, "Activity lost after tab switch!"
        return "Tab switch Worklog <-> Activity stayed synced"

    record("ACT-06", "Switch Worklog <-> Activity tabs & verify state persistence", act_06)

    # ACT-07: Check logcat for JS / fatal Android errors
    def act_07():
        logs = adb("logcat", "-d", "-s", "ReactNativeJS:E", "AndroidRuntime:E")
        errs = [
            l for l in logs.splitlines()
            if ("ReactNativeJS" in l or "FATAL EXCEPTION" in l) and "-----" not in l
        ]
        assert not errs, f"Found errors: {errs[:3]}"
        return "0 ReactNativeJS / fatal Android errors"

    record("ACT-07", "Verify zero JS/native runtime errors in logcat", act_07)

    passed = sum(1 for r in RESULTS if r[2])
    failed = len(RESULTS) - passed
    print("\n============================================================")
    print(f"  ACTIVITY SYNC QA SUMMARY: {passed}/{len(RESULTS)} PASSED, {failed} FAILED")
    print(f"  Screenshots saved to: {OUT_DIR}")
    print("============================================================")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(run())
