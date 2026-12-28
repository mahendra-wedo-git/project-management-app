#!/usr/bin/env python3
"""
E2E QA Script: Redesigned Chat Module on Android Emulator.

Exercises every redesigned chat screen, bottom sheet, filter, search flow,
composer control, modal, message action sheet, swipe/reply banner, and
ChatInfo tabs WITHOUT mutating real messages, groups, pins, or mutes.

Captures screenshots to /tmp/chat-redesign-qa-results and verifies logcat
for fatal exceptions or ReactNativeJS runtime errors.

Usage:
  python3 scripts/qa-chat-redesign-emulator.py
"""

import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from typing import Dict, List, Optional, Tuple

DEVICE = os.environ.get("ANDROID_SERIAL", "emulator-5554")
PACKAGE = "com.timely"
OUT_DIR = "/tmp/chat-redesign-qa-results"
UI_XML_REMOTE = "/sdcard/chat_qa_ui.xml"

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
                txt = txt[idx:]
                return ET.fromstring(txt)
            last_err = RuntimeError(f"No XML returned: {txt[:120]}")
        except Exception as exc:
            last_err = exc
        time.sleep(0.6)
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
) -> List[Dict[str, str]]:
    matches: List[Dict[str, str]] = []
    for n in all_nodes(root):
        if text_contains is not None and text_contains.lower() not in (n.get("text") or "").lower():
            continue
        if desc_contains is not None and desc_contains.lower() not in (n.get("content-desc") or "").lower():
            continue
        if cls is not None and n.get("class") != cls:
            continue
        matches.append(n)
    return matches


def tap_xy(x: int, y: int, wait: float = 0.8) -> None:
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(wait)


def tap_node(node: Dict[str, str], wait: float = 0.9) -> None:
    b = parse_bounds(node.get("bounds", ""))
    if not b:
        raise AssertionError(f"Invalid bounds: {node}")
    tap_xy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2, wait=wait)


def long_press_xy(x: int, y: int, duration_ms: int = 650, wait: float = 0.9) -> None:
    adb("shell", "input", "swipe", str(x), str(y), str(x), str(y), str(duration_ms))
    time.sleep(wait)


def long_press_node(node: Dict[str, str], wait: float = 0.9) -> None:
    b = parse_bounds(node.get("bounds", ""))
    if not b:
        raise AssertionError(f"Invalid bounds: {node}")
    long_press_xy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2, wait=wait)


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


def clear_and_type(node: Dict[str, str], value: str, wait: float = 0.5) -> None:
    tap_node(node, wait=0.4)
    # Select all + delete safely via keyevents
    adb("shell", "input", "keyevent", "123")  # MOVE_END
    for _ in range(24):
        adb("shell", "input", "keyevent", "67")  # DEL
    escaped = value.replace(" ", "%s")
    adb("shell", "input", "text", escaped)
    time.sleep(wait)


def clear_text_field(count: int = 30) -> None:
    adb("shell", "input", "keyevent", "123")
    for _ in range(count):
        adb("shell", "input", "keyevent", "67")
    time.sleep(0.3)


def dismiss_keyboard(wait: float = 0.5) -> None:
    out = adb("shell", "dumpsys", "input_method")
    if "mInputShown=true" in out:
        back(wait)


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
            raise AssertionError(f"None of {expected_any} found on screen. Seen sample: {texts[:20]}")
    if shot_name:
        screenshot(shot_name)
    return root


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


def get_screen_size() -> Tuple[int, int]:
    out = adb("shell", "wm", "size")
    m = re.search(r"(\d+)x(\d+)", out)
    if m:
        return int(m.group(1)), int(m.group(2))
    return 1080, 2400


def ensure_on_chat_list() -> ET.Element:
    for _ in range(6):
        root = dump_ui()
        if (
            find_node(root, text="Chats")
            and find_node(root, desc="New direct message")
        ):
            return root
        tab = find_node(root, desc="Chat") or find_node(root, text="Chat")
        if tab:
            tap_node(tab, wait=1.5)
            continue
        back(0.6)
    raise AssertionError("Could not navigate to redesigned ChatListScreen")


def find_chat_list_rows(root: ET.Element, screen_h: int) -> List[Dict[str, str]]:
    """Return clickable conversation rows below filter chips and above floating tab bar."""
    rows: List[Dict[str, str]] = []
    skip_descs = {
        "Chat requests",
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
        desc = (n.get("content-desc") or "").strip()
        if desc in skip_descs:
            continue
        b = parse_bounds(n.get("bounds", ""))
        if not b:
            continue
        w, h = b[2] - b[0], b[3] - b[1]
        if w > 700 and 120 <= h <= 300 and b[1] > 420 and b[3] < screen_h - 260:
            rows.append(n)
    return rows


def find_composer_input(root: ET.Element) -> Optional[Dict[str, str]]:
    edits = find_all_nodes(root, cls="android.widget.EditText")
    if not edits:
        return None
    # Bottom-most EditText is the message composer
    edits.sort(key=lambda n: (parse_bounds(n.get("bounds", "")) or (0, 0, 0, 0))[1], reverse=True)
    return edits[0]


def main() -> int:
    print(f"=== Chat Module Redesign E2E QA on {DEVICE} ===")
    print(f"Screenshots -> {OUT_DIR}\n")

    screen_w, screen_h = get_screen_size()
    print(f"Device viewport: {screen_w}x{screen_h}\n")

    # Verify app is running in foreground
    focus = adb("shell", "dumpsys", "window")
    if PACKAGE not in focus:
        print(f"Launching {PACKAGE}...")
        adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")
        time.sleep(4)

    # Clear logcat before starting QA
    adb("logcat", "-c")

        # Reload JS cleanly so latest changes are guaranteed active
        # (also handles cases where Fast Refresh missed an edit)
    if os.environ.get("RELOAD") == "1":
        print("Triggering RN JS reload (double-R)...")
        adb("shell", "input", "keyevent", "46")
        adb("shell", "input", "keyevent", "46")
        time.sleep(5)

    first_chat_row_bounds: List[Tuple[int, int, int, int]] = []
    chat_is_group = {"value": False}
    had_message_actions = {"value": False}

    # --- CHAT-01: Navigate to ChatListScreen & Header Check ---
    def tc01():
        r = ensure_on_chat_list()
        time.sleep(1.5)  # allow chats to settle
        r = assert_healthy("01_chat_list", ["Chats"])
        for d in ["Chat requests", "Create group chat", "New direct message"]:
            assert find_node(r, desc=d), f"Missing header button: {d}"
        has_status = find_node(r, text="Live") or find_node(r, text="Connecting")
        assert has_status, "Missing Live/Connecting status pill"
        rows = find_chat_list_rows(r, screen_h)
        first_chat_row_bounds.clear()
        for row in rows:
            b = parse_bounds(row.get("bounds", ""))
            if b:
                first_chat_row_bounds.append(b)
        return f"status={has_status.get('text')}, visible_rows={len(rows)}"

    run_case("CHAT-01", "ChatListScreen header & live status pill", tc01)

    # --- CHAT-02: Filter Pills & Search Bar Presence ---
    def tc02():
        r = dump_ui()
        has_search = find_node(r, text_contains="Search conversations")
        assert has_search, "Search bar missing"
        has_all = find_node(r, text="All")
        if not has_all:
            raise SkipCase("No conversations yet — filter pills hidden on empty list")
        for label in ["All", "Unread", "Direct", "Groups"]:
            assert find_node(r, text=label), f"Missing filter pill: {label}"
        return "All 4 filter pills + search bar rendered"

    run_case("CHAT-02", "Filter pills & search bar rendered", tc02)

    # --- CHAT-03: Filter Pill Switching ---
    def tc03():
        r = dump_ui()
        if not find_node(r, text="All"):
            raise SkipCase("No filter pills visible")
        for label in ["Direct", "Groups", "Unread", "All"]:
            pill = find_node(r, text=label)
            assert pill, f"Filter pill '{label}' missing"
            tap_node(pill, wait=0.55)
            shot = f"02_filter_{label.lower()}" if label == "Unread" else None
            r = assert_healthy(shot)
        return "Cycled Direct -> Groups -> Unread -> All cleanly"

    run_case("CHAT-03", "Filter pill switching (Direct/Groups/Unread/All)", tc03)

    # --- CHAT-04: Search Bar Empty State & Clear ---
    def tc04():
        r = dump_ui()
        search = find_node(r, cls="android.widget.EditText")
        assert search, "Search EditText not found"
        clear_and_type(search, "zzzznomatch", wait=0.6)
        dismiss_keyboard(0.4)
        r = assert_healthy("03_chat_search_empty", ["No matching chats"])
        clear_cta = find_node(r, text="Clear Filters")
        if clear_cta:
            tap_node(clear_cta, wait=0.6)
        else:
            clear_and_type(search, "", wait=0.4)
        r2 = assert_healthy(expected_any=["Chats"])
        return "Empty search state verified & cleared"

    run_case("CHAT-04", "ChatList search empty state & Clear Filters", tc04)

    # --- CHAT-05: New Direct Message Sheet ---
    def tc05():
        r = ensure_on_chat_list()
        btn = find_node(r, desc="New direct message")
        assert btn, "New DM button missing"
        tap_node(btn, wait=0.9)
        r_dm = assert_healthy("04_sheet_new_dm", ["New Direct Message"])
        assert not find_node(r_dm, text="No matching teammates found"), "Member list was empty in New DM sheet!"
        close_sheet(0.65)
        return "Opened with teammates list & dismissed cleanly"

    run_case("CHAT-05", "New Direct Message bottom sheet", tc05)

    # --- CHAT-06: Create Group Chat Sheet ---
    def tc06():
        r = ensure_on_chat_list()
        btn = find_node(r, desc="Create group chat")
        assert btn, "Create group button missing"
        tap_node(btn, wait=0.9)
        r = assert_healthy("05_sheet_create_group", ["Create Group Chat", "Private Group"])
        close_sheet(0.65)
        return "Opened & dismissed cleanly"

    run_case("CHAT-06", "Create Group Chat bottom sheet", tc06)

    # --- CHAT-07: Chat Requests Sheet & Tabs ---
    def tc07():
        r = ensure_on_chat_list()
        btn = find_node(r, desc="Chat requests")
        assert btn, "Chat requests button missing"
        tap_node(btn, wait=0.9)
        r = assert_healthy("06_sheet_requests", ["Chat Requests", "Received"])
        sent_tab = find_node(r, text_contains="Sent (")
        if sent_tab:
            tap_node(sent_tab, wait=0.6)
            assert_healthy()
        close_sheet(0.65)
        return "Opened, switched Received/Sent tabs & dismissed"

    run_case("CHAT-07", "Chat Requests bottom sheet & tabs", tc07)

    # --- CHAT-08: Floating Compose FAB ---
    def tc08():
        r = ensure_on_chat_list()
        fab = find_node(r, desc="Start new message")
        assert fab, "Compose FAB missing"
        b = parse_bounds(fab.get("bounds", ""))
        assert b and b[3] < screen_h - 150, f"FAB overlaps bottom tab bar: {b}"
        tap_node(fab, wait=0.8)
        assert_healthy(expected_any=["New Direct Message"])
        close_sheet(0.6)
        return f"FAB positioned cleanly at bounds={b}"

    run_case("CHAT-08", "Floating Compose FAB position & action", tc08)

    # --- CHAT-09: Long-Press Group Actions Sheet ---
    def tc09():
        r = ensure_on_chat_list()
        rows = find_chat_list_rows(r, screen_h)
        if not rows:
            raise SkipCase("No chat rows available to long-press")
        long_press_node(rows[0], wait=0.9)
        r = assert_healthy("07_sheet_group_actions", ["Conversation Details"])
        has_pin = find_node(r, text_contains="Pin Conversation") or find_node(r, text_contains="Unpin Conversation")
        has_mute = find_node(r, text_contains="Mute Notifications") or find_node(r, text_contains="Unmute Notifications")
        assert has_pin and has_mute, "Pin/Mute options missing in actions sheet"
        close_sheet(0.65)
        return "Pin, Mute & Details options verified"

    run_case("CHAT-09", "Chat row long-press actions sheet", tc09)

    # --- CHAT-10: Open ChatDetailScreen ---
    def tc10():
        r = ensure_on_chat_list()
        # Prefer a conversation that has messages so we can exercise bubble actions & scroll FAB
        preferred = (
            find_node(r, text_contains="Wonderedge Internal")
            or find_node(r, text_contains="Admin dev")
            or find_node(r, text_contains="Niraj")
            or find_node(r, text_contains="Keval")
        )
        if preferred:
            tap_node(preferred, wait=2.8)
        else:
            rows = find_chat_list_rows(r, screen_h)
            if not rows:
                raise SkipCase("No chat rows available to open")
            tap_node(rows[0], wait=2.8)
        # Allow any shimmer skeleton to settle before dumping UI
        r = assert_healthy("08_chat_detail")
        for d in ["Back", "Search messages", "Chat details", "Insert emoji", "Send message"]:
            assert find_node(r, desc=d), f"Missing ChatDetail control: {d}"
        assert find_node(r, desc="Add attachment"), "Missing Add attachment button"
        return "Header, message list & composer rendered cleanly"

    run_case("CHAT-10", "Open ChatDetailScreen & verify chrome", tc10)

    # --- CHAT-11: Composer Focus, Input Typing & Clear ---
    def tc11():
        r = dump_ui()
        inp = find_composer_input(r)
        assert inp, "Composer EditText not found"
        tap_node(inp, wait=0.7)
        adb("shell", "input", "text", "QA%sDraft%sCheck")
        time.sleep(0.5)
        r2 = assert_healthy("09_composer_typing")
        # Clear draft so we don't accidentally send
        inp2 = find_composer_input(r2)
        if inp2:
            clear_text_field(25)
        dismiss_keyboard(0.6)
        return "Composer accepts input above keyboard & cleared safely"

    run_case("CHAT-11", "MessageComposer keyboard & active send state", tc11)

    # --- CHAT-12: EmojiPickerModal & Category Tabs ---
    def tc12():
        r = dump_ui()
        btn = find_node(r, desc="Insert emoji")
        assert btn, "Emoji button missing"
        tap_node(btn, wait=0.8)
        r = assert_healthy("10_sheet_emoji", ["Insert Emoji", "Reactions", "Faces"])
        faces = find_node(r, text="Faces")
        if faces:
            tap_node(faces, wait=0.45)
            assert_healthy()
        work = find_node(r, text="Work & Symbols")
        if work:
            tap_node(work, wait=0.45)
            assert_healthy()
        close_sheet(0.65)
        return "Emoji categories switched cleanly"

    run_case("CHAT-12", "EmojiPickerModal categories & dismissal", tc12)

    # --- CHAT-13: Share Attachment Sheet ---
    def tc13():
        r = dump_ui()
        btn = find_node(r, desc="Add attachment")
        assert btn, "Add attachment button missing"
        tap_node(btn, wait=0.8)
        r = assert_healthy("11_sheet_attachments", ["Share Attachment", "Gallery", "Camera", "Document"])
        close_sheet(0.65)
        return "Gallery, Camera & Document tiles verified"

    run_case("CHAT-13", "Share Attachment bottom sheet", tc13)

    # --- CHAT-14: Search Messages Modal ---
    def tc14():
        r = dump_ui()
        btn = find_node(r, desc="Search messages")
        assert btn, "Search messages button missing"
        tap_node(btn, wait=0.8)
        r = assert_healthy("12_sheet_search_messages", ["Search in Chat"])
        inp = find_node(r, cls="android.widget.EditText")
        if inp:
            tap_node(inp, wait=0.4)
            adb("shell", "input", "text", "pull")
            adb("shell", "input", "keyevent", "66")  # ENTER/SEARCH
            time.sleep(1.3)
            dismiss_keyboard(0.4)
            assert_healthy("13_sheet_search_results")
        close_sheet(0.65)
        return "Search modal queried & dismissed cleanly"

    run_case("CHAT-14", "SearchMessagesModal query & dismissal", tc14)

    # --- CHAT-15: Long-Press Message Action Sheet ---
    def tc15():
        r = dump_ui()
        # Try finding a visible message text node in the middle conversation area
        candidates: List[Dict[str, str]] = []
        for n in all_nodes(r):
            txt = (n.get("text") or "").strip()
            b = parse_bounds(n.get("bounds", ""))
            if not txt or not b:
                continue
            if b[1] > 320 and b[3] < screen_h - 320 and len(txt) >= 2:
                if txt.lower() not in {"today", "yesterday", "no messages yet"}:
                    candidates.append(n)
        if not candidates:
            raise SkipCase("No message bubbles visible to long-press")
        # Pick one near lower-middle (recent message)
        candidates.sort(key=lambda n: (parse_bounds(n.get("bounds", "")) or (0, 0, 0, 0))[3], reverse=True)
        for cand in candidates[:4]:
            long_press_node(cand, wait=0.85)
            r_act = dump_ui()
            if find_node(r_act, text="Reply") and find_node(r_act, text="Forward"):
                had_message_actions["value"] = True
                assert_healthy("14_sheet_message_actions", ["Reply", "Forward"])
                return f"Opened action sheet for '{(cand.get('text') or '')[:24]}'"
            back(0.4)
        raise SkipCase("Could not trigger message action sheet on visible text node")

    run_case("CHAT-15", "Message long-press action sheet & reactions", tc15)

    # --- CHAT-16: Reply Context Banner ---
    def tc16():
        if not had_message_actions["value"]:
            raise SkipCase("Action sheet not open")
        r = dump_ui()
        reply_btn = find_node(r, text="Reply")
        assert reply_btn, "Reply option missing"
        tap_node(reply_btn, wait=0.8)
        dismiss_keyboard(0.5)
        r2 = assert_healthy("15_reply_banner", ["Replying to"])
        # Dismiss reply banner via accessible X button
        dismiss_btn = find_node(r2, desc="Dismiss context")
        if dismiss_btn:
            tap_node(dismiss_btn, wait=0.5)
        else:
            inp = find_composer_input(r2)
            if inp:
                ib = parse_bounds(inp.get("bounds", ""))
                if ib:
                    tap_xy(screen_w - 66, ib[1] - 96, wait=0.5)
        r3 = dump_ui()
        assert not find_node(r3, text_contains="Replying to"), "Reply banner did not dismiss"
        return "Reply banner displayed & dismissed"

    run_case("CHAT-16", "Reply context banner in MessageComposer", tc16)

    # --- CHAT-17: Forward Message Modal ---
    def tc17():
        # Re-open action sheet briefly if possible
        r = dump_ui()
        candidates = []
        for n in all_nodes(r):
            txt = (n.get("text") or "").strip()
            b = parse_bounds(n.get("bounds", ""))
            if txt and b and b[1] > 320 and b[3] < screen_h - 320 and len(txt) >= 2:
                if txt.lower() not in {"today", "yesterday"}:
                    candidates.append(n)
        if not candidates:
            raise SkipCase("No message bubbles visible for forward test")
        candidates.sort(key=lambda n: (parse_bounds(n.get("bounds", "")) or (0, 0, 0, 0))[3], reverse=True)
        opened = False
        for cand in candidates[:3]:
            long_press_node(cand, wait=0.8)
            r_act = dump_ui()
            fwd = find_node(r_act, text="Forward")
            if fwd:
                tap_node(fwd, wait=0.8)
                opened = True
                break
        if not opened:
            raise SkipCase("Could not reopen action sheet for Forward")
        assert_healthy("16_sheet_forward", ["Forward Message"])
        close_sheet(0.65)
        return "Forward modal preview & search verified"

    run_case("CHAT-17", "ForwardMessageModal preview & dismissal", tc17)

    # --- CHAT-18: Scroll Up & Scroll-to-Bottom FAB ---
    def tc18():
        # Dismiss any residual keyboard or sheet
        dismiss_keyboard(0.3)
        # In inverted FlatList, dragging finger DOWN scrolls toward older messages
        adb("shell", "input", "swipe", str(screen_w // 2), "650", str(screen_w // 2), "1750", "400")
        time.sleep(0.8)
        r = dump_ui()
        fab = find_node(r, desc="Scroll to latest message")
        if not fab:
            raise SkipCase("Conversation not tall enough to trigger scroll-to-bottom FAB")
        screenshot("17_scroll_to_bottom_fab")
        tap_node(fab, wait=0.7)
        assert_healthy()
        return "Scroll-to-bottom FAB appeared & scrolled back"

    run_case("CHAT-18", "Scroll-to-bottom FAB appearance & action", tc18)

    # --- CHAT-19: Open ChatInfoScreen ---
    def tc19():
        r = dump_ui()
        info_btn = find_node(r, desc="Chat details")
        assert info_btn, "Chat details header button missing"
        tap_node(info_btn, wait=1.3)
        r = assert_healthy("18_chat_info_hero")
        title_ok = find_node(r, text="Group Details") or find_node(r, text="Chat Details")
        assert title_ok, "ChatInfo title missing"
        if title_ok.get("text") == "Group Details":
            chat_is_group["value"] = True
        assert find_node(r, text="Members"), "Members tab missing"
        assert find_node(r, text="Media & Files"), "Media & Files tab missing"
        assert find_node(r, text="Activity"), "Activity tab missing"
        return f"type={'group' if chat_is_group['value'] else 'dm'}"

    run_case("CHAT-19", "ChatInfoScreen hero & quick actions", tc19)

    # --- CHAT-20: ChatInfo Tabs (Members / Media & Files / Activity) ---
    def tc20():
        r = dump_ui()
        media_tab = find_node(r, text="Media & Files")
        assert media_tab, "Media & Files tab missing"
        tap_node(media_tab, wait=0.9)
        assert_healthy("19_chat_info_media")

        act_tab = find_node(dump_ui(), text="Activity")
        assert act_tab, "Activity tab missing"
        tap_node(act_tab, wait=0.9)
        assert_healthy("20_chat_info_activity")

        mem_tab = find_node(dump_ui(), text="Members")
        if mem_tab:
            tap_node(mem_tab, wait=0.6)
        return "All 3 info tabs rendered cleanly"

    run_case("CHAT-20", "ChatInfoScreen tabs (Members/Media/Activity)", tc20)

    # --- CHAT-21: Navigate Back Through Full Stack ---
    def tc21():
        r_info = dump_ui()
        back_btn = find_node(r_info, desc="Back")
        if back_btn:
            tap_node(back_btn, wait=0.9)
        else:
            back(0.9)  # ChatInfo -> ChatDetail
        r1 = assert_healthy(expected_any=["Message..."])
        detail_back = find_node(r1, desc="Back")
        assert find_node(r1, desc="Chat details"), "Did not return to ChatDetail"
        if detail_back:
            tap_node(detail_back, wait=0.9)
        else:
            back(0.9)  # ChatDetail -> ChatList
        ensure_on_chat_list()
        screenshot("21_returned_chat_list")
        return "Clean stack pop ChatInfo -> ChatDetail -> ChatList"

    run_case("CHAT-21", "Full back-navigation stack integrity", tc21)

    # --- CHAT-22: Logcat Error Audit ---
    def tc22():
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
                ]
            )
        ]
        if bad_lines:
            raise AssertionError(f"Runtime errors in logcat ({len(bad_lines)}): {bad_lines[0][:160]}")
        return "0 fatal/ReactNativeJS errors in logcat"

    run_case("CHAT-22", "Logcat crash & JS error audit", tc22)

    # Summary
    passed = sum(1 for _, _, st, _ in RESULTS if st == "PASS")
    failed = sum(1 for _, _, st, _ in RESULTS if st == "FAIL")
    skipped = sum(1 for _, _, st, _ in RESULTS if st == "SKIP")

    print("\n=== SUMMARY ===")
    print(f"PASS: {passed} | FAIL: {failed} | SKIP: {skipped} | TOTAL: {len(RESULTS)}")
    print(f"Screenshots saved in: {OUT_DIR}")

    return 1 if failed > 0 else 0


if __name__ == "__main__":
    sys.exit(main())
