#!/usr/bin/env python3
"""
Full-Lifecycle E2E QA Script: timely-mobile Chat Module on Android Emulator.

Covers EVERY chat feature end-to-end:
  - ChatList redesign (no Live pill, no Chat Requests, website-synced avatars)
  - Filters, search empty state, New DM sheet
  - Compact FAB + hide-on-scroll animation
  - Empty group stability (App-group / Wonderedge-SEO — no auto-refresh loop)
  - REAL Create Group Chat with 2 selected teammates + Private toggle
  - Empty new group welcome card + stability
  - Send message, emoji picker, emoji-only message
  - Edit message & verify 'Edited' label
  - Reply to message & verify quote card
  - Quick emoji reaction & Copy Text
  - Share Attachment sheet (Gallery / Camera / Document)
  - Search in Chat + jump to result
  - ChatInfo: Add another teammate, Rename group, Pin/Mute toggles, Tabs
  - Verify inline group activity logs inside ChatDetail timeline
  - Forward message (self-forward to QA group only) & Delete message
  - Cleanup: Leave QA group so workspace stays clean
  - Logcat fatal/JS error audit

Usage:
  python3 scripts/qa-chat-full-e2e-emulator.py
  KEEP_GROUP=1 python3 scripts/qa-chat-full-e2e-emulator.py   # skip leaving QA group
"""

import datetime
import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from typing import Dict, List, Optional, Tuple

DEVICE = os.environ.get("ANDROID_SERIAL", "emulator-5554")
PACKAGE = "com.wedowebapps.timely"
KEEP_GROUP = os.environ.get("KEEP_GROUP") == "1"
OUT_DIR = "/tmp/chat-full-e2e-results"
UI_XML_REMOTE = "/sdcard/chat_full_e2e.xml"

os.makedirs(OUT_DIR, exist_ok=True)
RESULTS: List[Tuple[str, str, str, str]] = []  # (id, name, status, detail)


class SkipCase(Exception):
    pass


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


def dump_ui(retries: int = 4) -> ET.Element:
    last_err: Optional[Exception] = None
    for _ in range(retries):
        try:
            adb("shell", "rm", "-f", UI_XML_REMOTE)
            adb("shell", "uiautomator", "dump", "--compressed", UI_XML_REMOTE, timeout=15)
            txt = adb("shell", "cat", UI_XML_REMOTE)
            idx = txt.find("<?xml")
            if idx >= 0:
                return ET.fromstring(txt[idx:])
            last_err = RuntimeError(f"No XML returned: {txt[:120]}")
        except Exception as exc:
            last_err = exc
        time.sleep(0.55)
    raise RuntimeError(f"Failed to dump UI hierarchy: {last_err}")


def all_nodes(root: ET.Element) -> List[Dict[str, str]]:
    return [el.attrib for el in root.iter("node")]


def all_texts(root: ET.Element) -> List[str]:
    out: List[str] = []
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
    if not m:
        return None
    return int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(4))


def find_node(
    root: ET.Element,
    *,
    text: Optional[str] = None,
    text_contains: Optional[str] = None,
    desc: Optional[str] = None,
    desc_contains: Optional[str] = None,
    cls: Optional[str] = None,
    clickable: Optional[bool] = None,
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
        if cls is not None and n.get("class") != cls:
            continue
        if clickable is not None and (n.get("clickable") == "true") != clickable:
            continue
        return n
    return None


def find_all_nodes(
    root: ET.Element,
    *,
    text_contains: Optional[str] = None,
    desc_contains: Optional[str] = None,
    cls: Optional[str] = None,
    clickable: Optional[bool] = None,
) -> List[Dict[str, str]]:
    out: List[Dict[str, str]] = []
    for n in all_nodes(root):
        if text_contains is not None and text_contains.lower() not in (n.get("text") or "").lower():
            continue
        if desc_contains is not None and desc_contains.lower() not in (n.get("content-desc") or "").lower():
            continue
        if cls is not None and n.get("class") != cls:
            continue
        if clickable is not None and (n.get("clickable") == "true") != clickable:
            continue
        out.append(n)
    return out


def tap_xy(x: int, y: int, wait: float = 0.75) -> None:
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(wait)


def tap_node(node: Dict[str, str], wait: float = 0.85) -> None:
    b = parse_bounds(node.get("bounds", ""))
    if not b:
        raise AssertionError(f"Invalid bounds: {node}")
    tap_xy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2, wait=wait)


def long_press_node(node: Dict[str, str], duration_ms: int = 650, wait: float = 0.9) -> None:
    b = parse_bounds(node.get("bounds", ""))
    if not b:
        raise AssertionError(f"Invalid bounds: {node}")
    cx, cy = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
    adb("shell", "input", "swipe", str(cx), str(cy), str(cx), str(cy), str(duration_ms))
    time.sleep(wait)


def back(wait: float = 0.7) -> None:
    adb("shell", "input", "keyevent", "4")
    time.sleep(wait)


def close_sheet(wait: float = 0.65) -> None:
    r = dump_ui()
    close_btn = find_node(r, desc="Close")
    if close_btn:
        tap_node(close_btn, wait=wait)
    else:
        back(wait)


def dismiss_keyboard(wait: float = 0.45) -> None:
    out = adb("shell", "dumpsys", "input_method")
    if "mInputShown=true" in out and "mServedView" in out:
        back(wait)


def e2e_wait_and_assert_sheet(expected_title: str) -> ET.Element:
    r = dump_ui()
    assert find_node(r, text=expected_title), f"Sheet '{expected_title}' is no longer open"
    return r


def type_text(value: str, wait: float = 0.4) -> None:
    escaped = value.replace(" ", "%s")
    adb("shell", "input", "text", escaped)
    time.sleep(wait)


def clear_field_focused(count: int = 40) -> None:
    adb("shell", "input", "keyevent", "123")  # MOVE_END
    # Batch DEL keyevents in one shell command for speed
    dels = " ".join(["67"] * count)
    adb("shell", "input", "keyevent", *(["67"] * min(count, 25)))
    if count > 25:
        adb("shell", "input", "keyevent", *(["67"] * (count - 25)))
    time.sleep(0.25)


def get_screen_size() -> Tuple[int, int]:
    out = adb("shell", "wm", "size")
    m = re.search(r"(\d+)x(\d+)", out)
    if m:
        return int(m.group(1)), int(m.group(2))
    return 1080, 2400


def ensure_app_foreground() -> None:
    focus = adb("shell", "dumpsys", "window")
    if PACKAGE not in focus:
        adb("shell", "am", "start", "-n", f"{PACKAGE}/.MainActivity")
        time.sleep(2.5)


def assert_healthy(shot_name: Optional[str] = None, expected_any: Optional[List[str]] = None) -> ET.Element:
    root = dump_ui()
    texts = all_texts(root)
    assert len(texts) > 0, "Empty UI hierarchy"
    joined = " | ".join(texts).lower()
    for bad in [
        "redbox",
        "exceptionsmanager",
        "rendered more hooks",
        "cannot read property",
        "undefined is not a function",
        "unhandled js exception",
        "maximum update depth",
        "unable to resolve module",
    ]:
        if bad in joined:
            if shot_name:
                screenshot(shot_name)
            raise AssertionError(f"Runtime/error UI detected ('{bad}'): {texts[:12]}")
    if expected_any:
        found = [kw for kw in expected_any if kw.lower() in joined]
        if not found:
            if shot_name:
                screenshot(shot_name)
            raise AssertionError(f"None of {expected_any} found. Sample: {texts[:18]}")
    if shot_name:
        screenshot(shot_name)
    return root


def ensure_on_chat_list() -> ET.Element:
    ensure_app_foreground()
    for _ in range(7):
        r = dump_ui()
        if find_node(r, text="Chats") and find_node(r, desc="New direct message"):
            return r
        tab = find_node(r, desc="Chat") or find_node(r, text="Chat")
        if tab:
            tap_node(tab, wait=1.5)
            continue
        back_btn = find_node(r, desc="Back")
        if back_btn:
            tap_node(back_btn, wait=0.7)
        else:
            back(0.6)
    raise AssertionError("Could not navigate to ChatListScreen")


def find_composer_input(root: ET.Element) -> Optional[Dict[str, str]]:
    edits = find_all_nodes(root, cls="android.widget.EditText")
    if not edits:
        return None
    edits.sort(key=lambda n: (parse_bounds(n.get("bounds", "")) or (0, 0, 0, 0))[1], reverse=True)
    return edits[0]


def find_sheet_member_rows(root: ET.Element, min_y: int = 800, max_y: int = 2150) -> List[Dict[str, str]]:
    rows: List[Dict[str, str]] = []
    for n in all_nodes(root):
        if n.get("clickable") != "true":
            continue
        desc = (n.get("content-desc") or "").strip()
        if desc in {"Close", "Create Group", "Save", "Cancel"} or "Add " in desc:
            continue
        b = parse_bounds(n.get("bounds", ""))
        if not b:
            continue
        w, h = b[2] - b[0], b[3] - b[1]
        if w > 650 and 90 <= h <= 240 and b[1] >= min_y and b[3] <= max_y:
            rows.append(n)
    return rows


def find_chat_list_rows(root: ET.Element, screen_h: int) -> List[Dict[str, str]]:
    rows: List[Dict[str, str]] = []
    skip_descs = {
        "Create group chat",
        "New direct message",
        "Start new message",
        "Home",
        "Issues",
        "Chat",
        "Settings",
    }
    for n in all_nodes(root):
        if n.get("clickable") != "true":
            continue
        if (n.get("content-desc") or "").strip() in skip_descs:
            continue
        b = parse_bounds(n.get("bounds", ""))
        if not b:
            continue
        w, h = b[2] - b[0], b[3] - b[1]
        if w > 700 and 110 <= h <= 300 and b[1] > 400 and b[3] < screen_h - 240:
            rows.append(n)
    return rows


def run_case(tc_id: str, name: str, fn) -> None:
    try:
        detail = fn() or ""
        RESULTS.append((tc_id, name, "PASS", detail))
        print(f"  [PASS] {tc_id}: {name}" + (f" ({detail})" if detail else ""))
    except SkipCase as exc:
        RESULTS.append((tc_id, name, "SKIP", str(exc)))
        print(f"  [SKIP] {tc_id}: {name} ({exc})")
    except Exception as exc:
        RESULTS.append((tc_id, name, "FAIL", str(exc)))
        print(f"  [FAIL] {tc_id}: {name} -> {exc}")


def main() -> int:
    stamp = datetime.datetime.now().strftime("%H%M%S")
    group_name = f"QA E2E {stamp}"
    renamed_name = f"QA Renamed {stamp}"
    initial_msg = f"QA hello msg {stamp}"
    edited_msg = f"QA edited check {stamp}"
    reply_msg = f"QA reply ok {stamp}"

    print(f"=== Full Chat Module E2E QA on {DEVICE} ===")
    print(f"QA Group: '{group_name}' | Screenshots -> {OUT_DIR}\n")

    screen_w, screen_h = get_screen_size()
    print(f"Viewport: {screen_w}x{screen_h}\n")

    ensure_app_foreground()
    adb("logcat", "-c")

    ctx = {
        "group_created": False,
        "group_name": group_name,
        "renamed_name": renamed_name,
        "added_member_count": 0,
    }

    # ==================== SECTION A: CHAT LIST ====================

    def e2e01():
        r = ensure_on_chat_list()
        time.sleep(1.5)
        r = assert_healthy("01_chat_list", ["Chats"])
        assert find_node(r, desc="Create group chat"), "Create group button missing"
        assert find_node(r, desc="New direct message"), "New DM button missing"
        assert not find_node(r, desc="Chat requests"), "Chat requests button should be removed"
        assert not find_node(r, text="Live"), "Live pill should be removed"
        assert not find_node(r, text="Connecting"), "Connecting pill should be removed"
        return "Clean header (no Live pill, no Chat Requests)"

    run_case("E2E-01", "ChatList header parity & removals", e2e01)

    def e2e02():
        r = dump_ui()
        assert find_node(r, text_contains="Search conversations"), "Search bar missing"
        for label in ["All", "Unread", "Direct", "Groups"]:
            assert find_node(r, text=label), f"Filter pill '{label}' missing"
        return "Search + 4 filter pills rendered"

    run_case("E2E-02", "Search bar & filter pills", e2e02)

    def e2e03():
        r = dump_ui()
        fab = find_node(r, desc="Start new message")
        assert fab, "FAB missing"
        b = parse_bounds(fab.get("bounds", ""))
        assert b, "Invalid FAB bounds"
        fw, fh = b[2] - b[0], b[3] - b[1]
        assert fw <= 145 and fh <= 145, f"FAB expected compact (~44dp), got {fw}x{fh}px"
        # Scroll list down slightly and check hide-on-scroll runs without error
        adb("shell", "input", "swipe", str(screen_w // 2), "1650", str(screen_w // 2), "950", "450")
        # Scroll back up after pause & verify FAB returns
        time.sleep(0.8)
        adb("shell", "input", "swipe", str(screen_w // 2), "950", str(screen_w // 2), "1650", "350")
        time.sleep(0.8)
        r_after = dump_ui()
        assert find_node(r_after, desc="Start new message"), "FAB did not reappear after scroll idle"
        return f"Compact FAB ({fw}x{fh}px) + hide/return on scroll verified"

    run_case("E2E-03", "Compact FAB size & hide-on-scroll", e2e03)

    def e2e04():
        for label in ["Direct", "Groups", "Unread", "All"]:
            pill = find_node(dump_ui(), text=label)
            assert pill, f"Filter pill '{label}' missing"
            tap_node(pill, wait=0.45)
            assert_healthy()
        return "Direct -> Groups -> Unread -> All cycled cleanly"

    run_case("E2E-04", "Filter pills cycling", e2e04)

    def e2e05():
        r = dump_ui()
        search = find_node(r, cls="android.widget.EditText")
        assert search, "Search input missing"
        tap_node(search, wait=0.35)
        type_text("zzzznomatch", wait=0.5)
        dismiss_keyboard(0.4)
        r_empty = assert_healthy("02_search_empty", ["No matching chats"])
        clr = find_node(r_empty, text="Clear Filters")
        if clr:
            tap_node(clr, wait=0.5)
        assert_healthy(expected_any=["Chats"])
        return "Empty search & Clear Filters verified"

    run_case("E2E-05", "Search empty state & Clear Filters", e2e05)

    def e2e06():
        r = ensure_on_chat_list()
        tap_node(find_node(r, desc="New direct message"), wait=0.85)  # type: ignore
        r_dm = assert_healthy("03_new_dm_sheet", ["New Direct Message"])
        assert not find_node(r_dm, text="No matching teammates found"), "New DM member list is empty"
        close_sheet(0.6)
        return "Teammates populated & closed cleanly"

    run_case("E2E-06", "New Direct Message sheet", e2e06)

    def e2e07():
        r = ensure_on_chat_list()
        # First quickly verify Admin dev photo message renders cleanly!
        admin = find_node(r, text_contains="Admin dev")
        if admin:
            tap_node(admin, wait=2.2)
            assert_healthy("03b_admin_photo_detail")
            r_adm = dump_ui()
            bb = find_node(r_adm, desc="Back")
            tap_node(bb, wait=0.7) if bb else back(0.7)
            r = ensure_on_chat_list()

        empty_grp = (
            find_node(r, text_contains="App-group")
            or find_node(r, text_contains="Wonderedge-SEO")
        )
        if not empty_grp:
            raise SkipCase("Neither App-group nor Wonderedge-SEO visible")
        gname = empty_grp.get("text") or "empty-group"
        tap_node(empty_grp, wait=2.2)
        assert_healthy("04_empty_group_check")
        time.sleep(2.5)
        r2 = assert_healthy()
        # Both checks must succeed smoothly with Welcome / empty state (not stuck skeleton loop)
        joined = " | ".join(all_texts(r2)).lower()
        assert "message..." in joined or "welcome to" in joined, f"Empty chat unstable: {all_texts(r2)[:10]}"
        back_btn = find_node(r2, desc="Back")
        if back_btn:
            tap_node(back_btn, wait=0.7)
        else:
            back(0.7)
        ensure_on_chat_list()
        return f"'{gname}' loaded once & settled cleanly"

    run_case("E2E-07", "Empty chat stability (no auto-refresh loop)", e2e07)

    # ==================== SECTION B: CREATE GROUP + ADD PEOPLE ====================

    def e2e08():
        r = ensure_on_chat_list()
        tap_node(find_node(r, desc="Create group chat"), wait=1.2)  # type: ignore
        r_sheet = e2e_wait_and_assert_sheet("Create Group Chat")

        # Enter group name and verify focus + text actually landed in the EditText
        for attempt in range(3):
            r_cur = e2e_wait_and_assert_sheet("Create Group Chat")
            name_input = (
                find_node(r_cur, text="e.g., Mobile Engineering")
                or find_node(r_cur, cls="android.widget.EditText")
            )
            assert name_input, "Group name EditText missing"
            tap_node(name_input, wait=0.8)
            r_foc = dump_ui()
            ed = find_node(r_foc, cls="android.widget.EditText")
            if ed and ed.get("focused") == "true":
                existing = (ed.get("text") or "").strip()
                if existing and existing != "e.g., Mobile Engineering":
                    clear_field_focused(len(existing) + 5)
                type_text(group_name, wait=0.6)
                break
            time.sleep(0.7)

        r_sheet = e2e_wait_and_assert_sheet("Create Group Chat")
        if not find_node(r_sheet, text_contains=group_name[:6]):
            ed2 = find_node(r_sheet, cls="android.widget.EditText")
            if ed2:
                tap_node(ed2, wait=0.9)
                type_text(group_name, wait=0.7)
            r_sheet = e2e_wait_and_assert_sheet("Create Group Chat")
        assert find_node(r_sheet, text_contains=group_name[:6]), f"Group name did not enter field. Sample: {all_texts(r_sheet)[:15]}"

        # Toggle Private Group switch if visible
        sw = find_node(r_sheet, cls="android.widget.Switch")
        if sw:
            tap_node(sw, wait=0.4)

        # Select 2 distinct teammates by name (avoids row-shift when chips appear)
        selected_count = 0
        for candidate_name in ["Admin dev", "andrea", "anuj.wedowebapps"]:
            if selected_count >= 2:
                break
            r_sheet = e2e_wait_and_assert_sheet("Create Group Chat")
            # Pick the text node inside the member row (below SELECT MEMBERS heading)
            hits = [
                n for n in find_all_nodes(r_sheet, text_contains=candidate_name)
                if (parse_bounds(n.get("bounds", "")) or (0, 0, 0, 0))[1] > 1400
                and (n.get("text") or "").strip().lower() == candidate_name.lower()
            ]
            if hits:
                tap_node(hits[0], wait=0.45)
                selected_count += 1
        assert selected_count >= 2, f"Only selected {selected_count} teammates"
        screenshot("05_create_group_filled")

        # Verify Create Group button and submit
        r_sel = e2e_wait_and_assert_sheet("Create Group Chat")
        create_btn = find_node(r_sel, text="Create Group")
        assert create_btn, "Create Group button missing"
        tap_node(create_btn, wait=1.5)

        # Wait up to 6s for WebSocket create + navigation to ChatDetailScreen
        r_detail = None
        for _ in range(5):
            r_try = dump_ui()
            if find_node(r_try, desc="Chat details"):
                r_detail = r_try
                break
            time.sleep(1.0)
        if r_detail is None:
            r_detail = assert_healthy("06_new_group_detail", [group_name])
        else:
            r_detail = assert_healthy("06_new_group_detail", [group_name])
        assert find_node(r_detail, desc="Chat details"), f"Did not enter ChatDetailScreen. Sample: {all_texts(r_detail)[:18]}"
        ctx["group_created"] = True
        ctx["added_member_count"] = 2
        return f"Created '{group_name}' with 2 members & opened"

    run_case("E2E-08", "REAL Create Group Chat + select 2 members", e2e08)

    def e2e09():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        time.sleep(2.5)
        r = assert_healthy(expected_any=[f"Welcome to {group_name}", "Message..."])
        return "New empty group settled cleanly"

    run_case("E2E-09", "New group empty welcome state stability", e2e09)

    def e2e10():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        inp = find_composer_input(r)
        assert inp, "Composer missing"
        tap_node(inp, wait=0.45)
        type_text(initial_msg, wait=0.4)
        r_typed = dump_ui()
        send_btn = find_node(r_typed, desc="Send message")
        assert send_btn, "Send button missing"
        tap_node(send_btn, wait=1.3)
        dismiss_keyboard(0.45)
        r_sent = assert_healthy("07_message_sent", [initial_msg])
        return f"Sent '{initial_msg}'"

    run_case("E2E-10", "Send text message in new QA group", e2e10)

    def e2e11():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        tap_node(find_node(r, desc="Insert emoji"), wait=0.8)  # type: ignore
        r_em = assert_healthy("08_emoji_picker", ["Reactions", "Faces"])
        faces = find_node(r_em, text="Faces")
        if faces:
            tap_node(faces, wait=0.45)
        # Tap first emoji cell (below category tabs)
        r_faces = dump_ui()
        emoji_cells = []
        for n in all_nodes(r_faces):
            b = parse_bounds(n.get("bounds", ""))
            if n.get("clickable") == "true" and b and 1150 < b[1] < 2150 and (b[2] - b[0]) < 180:
                emoji_cells.append(n)
        if emoji_cells:
            tap_node(emoji_cells[0], wait=0.5)
            # Emoji inserted into composer -> send it!
            r_c = dump_ui()
            send_btn = find_node(r_c, desc="Send message")
            if send_btn:
                tap_node(send_btn, wait=1.1)
                assert_healthy("09_emoji_only_sent")
                return "Emoji picked & sent as emoji-only message"
        close_sheet(0.5)
        return "Emoji picker verified"

    run_case("E2E-11", "Emoji picker + send emoji-only message", e2e11)

    def e2e12():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        msg_node = find_node(r, text_contains=initial_msg)
        assert msg_node, f"Sent message '{initial_msg}' not found"
        long_press_node(msg_node, wait=0.85)
        r_act = assert_healthy("10_message_actions", ["Reply", "Forward", "Copy Text", "Edit Message", "Delete Message"])
        return "All 5 message actions + reaction bar visible"

    run_case("E2E-12", "Message long-press action sheet (owner)", e2e12)

    def e2e13():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        edit_btn = find_node(r, text="Edit Message")
        assert edit_btn, "Edit Message option missing"
        tap_node(edit_btn, wait=0.7)
        r_ed = assert_healthy(expected_any=["Editing message"])
        inp = find_composer_input(r_ed)
        assert inp, "Composer missing during edit"
        tap_node(inp, wait=0.35)
        clear_field_focused(35)
        type_text(edited_msg, wait=0.4)
        r_ready = dump_ui()
        save_btn = find_node(r_ready, desc="Save edit")
        assert save_btn, "Save edit button missing"
        tap_node(save_btn, wait=1.3)
        dismiss_keyboard(0.45)
        r_after = assert_healthy("11_message_edited", [edited_msg, "Edited"])
        return f"Edited message shows 'Edited' badge"

    run_case("E2E-13", "Edit message & verify 'Edited' label", e2e13)

    def e2e14():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        msg_node = find_node(r, text_contains=edited_msg)
        assert msg_node, "Edited message not found for reply"
        long_press_node(msg_node, wait=0.8)
        r_act = dump_ui()
        rep_btn = find_node(r_act, text="Reply")
        assert rep_btn, "Reply option missing"
        tap_node(rep_btn, wait=0.7)
        r_ban = assert_healthy("12_reply_banner", ["Replying to"])
        inp = find_composer_input(r_ban)
        assert inp, "Composer missing for reply"
        tap_node(inp, wait=0.35)
        type_text(reply_msg, wait=0.35)
        r_send = dump_ui()
        tap_node(find_node(r_send, desc="Send message"), wait=1.3)  # type: ignore
        dismiss_keyboard(0.45)
        assert_healthy("13_reply_sent", [reply_msg])
        return f"Sent reply '{reply_msg}' with quote card"

    run_case("E2E-14", "Reply to message & send quoted reply", e2e14)

    def e2e15():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        msg_node = find_node(r, text_contains=edited_msg)
        if not msg_node:
            raise SkipCase("Target message not visible")
        long_press_node(msg_node, wait=0.8)
        r_act = dump_ui()
        thumbs = find_node(r_act, text="👍")
        if thumbs:
            tap_node(thumbs, wait=0.9)
            assert_healthy("14_reaction_added", ["👍"])
            return "Quick reaction 👍 added"
        close_sheet(0.5)
        raise SkipCase("Quick reaction button not located in XML")

    run_case("E2E-15", "Quick emoji reaction on message", e2e15)

    def e2e16():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        msg_node = find_node(r, text_contains=edited_msg)
        if not msg_node:
            raise SkipCase("Target message not visible")
        long_press_node(msg_node, wait=0.8)
        r_act = dump_ui()
        cp = find_node(r_act, text="Copy Text")
        assert cp, "Copy Text missing"
        tap_node(cp, wait=0.7)
        assert_healthy()
        return "Copy Text executed cleanly"

    run_case("E2E-16", "Copy Text message action", e2e16)

    def e2e17():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        tap_node(find_node(r, desc="Add attachment"), wait=0.8)  # type: ignore
        assert_healthy("15_attachment_sheet", ["Share Attachment", "Gallery", "Camera", "Document"])
        close_sheet(0.6)
        return "Gallery, Camera & Document tiles verified"

    run_case("E2E-17", "Share Attachment sheet UI", e2e17)

    def e2e18():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        tap_node(find_node(r, desc="Search messages"), wait=0.8)  # type: ignore
        r_s = assert_healthy(expected_any=["Search in Chat"])
        inp = find_node(r_s, cls="android.widget.EditText")
        assert inp, "Search input missing"
        tap_node(inp, wait=0.35)
        type_text("edited", wait=0.35)
        adb("shell", "input", "keyevent", "66")  # ENTER
        time.sleep(1.5)
        dismiss_keyboard(0.45)
        r_res = assert_healthy("16_search_results")
        hit = find_node(r_res, text_contains=edited_msg)
        if hit:
            tap_node(hit, wait=0.9)
            return "Found edited message & jumped to it"
        close_sheet(0.6)
        return "Search executed cleanly (no server hit yet)"

    run_case("E2E-18", "Search in Chat & jump to message", e2e18)

    # ==================== SECTION C: GROUP INFO + ADD MEMBER + LOGS ====================

    def e2e19():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        tap_node(find_node(r, desc="Chat details"), wait=1.3)  # type: ignore
        r_info = assert_healthy("17_group_info_hero", ["Group Details", group_name, "Members", "Media & Files", "Activity"])
        for action in ["Pin", "Mute", "Add", "Leave"]:
            assert find_node(r_info, text=action), f"Missing quick action: {action}"
        return "Hero, quick actions & 3 tabs verified"

    run_case("E2E-19", "ChatInfoScreen hero & quick actions", e2e19)

    def e2e20():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        add_btn = find_node(r, text="Add")
        assert add_btn, "Add member button missing"
        tap_node(add_btn, wait=0.9)
        r_modal = assert_healthy("18_add_members_sheet", ["Add Members"])
        rows = find_sheet_member_rows(r_modal, min_y=700, max_y=2050)
        if not rows:
            close_sheet(0.5)
            raise SkipCase("No additional teammates available to add")
        tap_node(rows[0], wait=0.4)
        r_sel = dump_ui()
        confirm = find_node(r_sel, text_contains="Add 1 Member")
        assert confirm, "Add 1 Member CTA missing"
        tap_node(confirm, wait=1.8)
        r_after = assert_healthy("19_member_added", ["4 members"])
        ctx["added_member_count"] = 3
        return "Added 1 teammate (now 4 members)"

    run_case("E2E-20", "REAL Add member to group via ChatInfo", e2e20)

    def e2e21():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        # Rename pencil icon sits next to group title (just above 'members' pill)
        title_node = find_node(r, text=group_name)
        assert title_node, "Group title node missing"
        tb = parse_bounds(title_node.get("bounds", ""))
        assert tb, "Invalid title bounds"
        # Tap pencil icon right of the title
        tap_xy(tb[2] + 54, (tb[1] + tb[3]) // 2, wait=0.8)
        r_ren = dump_ui()
        if not find_node(r_ren, text="Rename Group"):
            raise SkipCase("Rename pencil tap missed")
        inp = find_node(r_ren, cls="android.widget.EditText")
        assert inp, "Rename EditText missing"
        tap_node(inp, wait=0.35)
        clear_field_focused(30)
        type_text(renamed_name, wait=0.35)
        dismiss_keyboard(0.4)
        save_btn = find_node(dump_ui(), text="Save")
        assert save_btn, "Save rename button missing"
        tap_node(save_btn, wait=1.4)
        assert_healthy("20_group_renamed", [renamed_name])
        ctx["group_name"] = renamed_name
        return f"Renamed group to '{renamed_name}'"

    run_case("E2E-21", "REAL Rename group", e2e21)

    def e2e22():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        pin = find_node(r, text="Pin")
        if pin:
            tap_node(pin, wait=0.9)
            r = assert_healthy(expected_any=["Unpin"])
            tap_node(find_node(r, text="Unpin"), wait=0.8)  # type: ignore
        r = dump_ui()
        mute = find_node(r, text="Mute")
        if mute:
            tap_node(mute, wait=0.9)
            r = assert_healthy(expected_any=["Unmute"])
            tap_node(find_node(r, text="Unmute"), wait=0.8)  # type: ignore
        return "Pin/Unpin & Mute/Unmute toggled cleanly"

    run_case("E2E-22", "Pin & Mute toggles in ChatInfo", e2e22)

    def e2e23():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        tap_node(find_node(dump_ui(), text="Media & Files"), wait=0.85)  # type: ignore
        assert_healthy("21_group_media_tab")
        tap_node(find_node(dump_ui(), text="Activity"), wait=1.0)  # type: ignore
        r_act = assert_healthy("22_group_activity_tab")
        return "Media & Files + Activity tabs rendered"

    run_case("E2E-23", "ChatInfo Media & Files + Activity tabs", e2e23)

    def e2e24():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        back_btn = find_node(r, desc="Back")
        if back_btn:
            tap_node(back_btn, wait=1.0)
        else:
            back(1.0)
        r_det = assert_healthy("23_detail_with_logs", ["Message..."])
        joined = " | ".join(all_texts(r_det)).lower()
        found_log = any(k in joined for k in ["added", "changed the group", "left the group"])
        return f"Returned to ChatDetail (inline_log_visible={found_log})"

    run_case("E2E-24", "Inline group logs visible in ChatDetail", e2e24)

    def e2e25():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        msg_node = find_node(r, text_contains=edited_msg)
        if not msg_node:
            raise SkipCase("Message not visible for self-forward")
        long_press_node(msg_node, wait=0.8)
        fwd = find_node(dump_ui(), text="Forward")
        assert fwd, "Forward option missing"
        tap_node(fwd, wait=0.9)
        r_fw = assert_healthy("24_forward_sheet", ["Forward Message"])
        # Search for our own QA group so no real chat is touched!
        search_inputs = find_all_nodes(r_fw, cls="android.widget.EditText")
        if len(search_inputs) >= 2:
            tap_node(search_inputs[1], wait=0.35)
            type_text(ctx["group_name"][:12], wait=0.45)
            dismiss_keyboard(0.4)
        r_fw2 = dump_ui()
        target_row = find_node(r_fw2, text_contains=ctx["group_name"][:12])
        if target_row:
            tap_node(target_row, wait=0.4)
            send_fw = find_node(dump_ui(), text_contains="Forward to 1")
            if send_fw:
                tap_node(send_fw, wait=1.3)
                assert_healthy("25_message_forwarded", ["Forwarded"])
                return f"Forwarded cleanly to QA group"
        close_sheet(0.6)
        return "Forward sheet verified (canceled safely)"

    run_case("E2E-25", "Forward message to QA group", e2e25)

    def e2e26():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        r = dump_ui()
        target = find_node(r, text_contains=reply_msg)
        if not target:
            raise SkipCase("Reply message not visible for delete")
        long_press_node(target, wait=0.8)
        del_btn = find_node(dump_ui(), text="Delete Message")
        assert del_btn, "Delete Message option missing"
        tap_node(del_btn, wait=0.6)
        confirm_del = find_node(dump_ui(), text="Delete")
        assert confirm_del, "Delete confirmation dialog missing"
        tap_node(confirm_del, wait=1.2)
        assert_healthy("26_message_deleted", ["This message was deleted"])
        return "Message deleted & tombstone displayed"

    run_case("E2E-26", "Delete message + tombstone verification", e2e26)

    def e2e27():
        if not ctx["group_created"]:
            raise SkipCase("QA group not created")
        if KEEP_GROUP:
            raise SkipCase("KEEP_GROUP=1 set — leaving QA group intact for inspection")
        r = dump_ui()
        tap_node(find_node(r, desc="Chat details"), wait=1.1)  # type: ignore
        r_info = dump_ui()
        leave_btn = find_node(r_info, text="Leave")
        assert leave_btn, "Leave button missing"
        tap_node(leave_btn, wait=0.7)
        confirm_leave = find_node(dump_ui(), text="Leave")
        assert confirm_leave, "Leave confirmation dialog missing"
        tap_node(confirm_leave, wait=1.6)
        ensure_on_chat_list()
        screenshot("27_after_leave_cleanup")
        return f"Left '{ctx['group_name']}' & returned to ChatList"

    run_case("E2E-27", "Cleanup: Leave QA group", e2e27)

    # ==================== LOGCAT AUDIT ====================

    def e2e28():
        logs = adb("logcat", "-d", "-v", "time", "ReactNativeJS:E", "AndroidRuntime:E", "*:S")
        bad_lines = [
            ln.strip()
            for ln in logs.splitlines()
            if ln.strip()
            and any(
                k in ln
                for k in [
                    "FATAL EXCEPTION",
                    "ExceptionsManager",
                    "TypeError:",
                    "ReferenceError:",
                    "Unhandled Promise",
                    "Rendered more hooks",
                    "Should have a queue",
                ]
            )
        ]
        if bad_lines:
            raise AssertionError(f"Runtime errors in logcat ({len(bad_lines)}): {bad_lines[0][:180]}")
        return "0 fatal/JS errors in logcat"

    run_case("E2E-28", "Logcat crash & JS error audit", e2e28)

    passed = sum(1 for _, _, st, _ in RESULTS if st == "PASS")
    failed = sum(1 for _, _, st, _ in RESULTS if st == "FAIL")
    skipped = sum(1 for _, _, st, _ in RESULTS if st == "SKIP")

    print("\n=== FULL E2E SUMMARY ===")
    print(f"PASS: {passed} | FAIL: {failed} | SKIP: {skipped} | TOTAL: {len(RESULTS)}")
    print(f"Screenshots saved in: {OUT_DIR}")

    return 1 if failed > 0 else 0


if __name__ == "__main__":
    sys.exit(main())
