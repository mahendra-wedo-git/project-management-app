#!/usr/bin/env python3
"""
Comprehensive E2E RBAC QA Automation Script for Timely Mobile (iOS Simulator).

Verifies:
  - Workspace Settings permissions (General, Members, Department, Export, Integrations)
  - Project Feature Creation permissions (Work Items, Sprints/Cycles, Modules, Views, Pages)
  - Project Settings permissions (General, Members, Features, States, Labels, Estimates,
    Ticket Types, Automations)

Uses macOS Vision OCR + CGEvent taps on the active booted iOS Simulator
(`com.wedowebapps.timely`).

Usage:
  python3 e2e/qa_rbac_ios.py --phase baseline
  python3 e2e/qa_rbac_ios.py --phase post_fix --roles Admin,Manager,TeamLead,Employee
  python3 e2e/qa_rbac_ios.py --phase verify_employee --roles Employee
"""

import argparse
import json
import os
import subprocess
import sys
import tempfile
import time
from dataclasses import asdict, dataclass, field
from typing import Dict, List, Optional, Tuple

BUNDLE_ID = "com.wedowebapps.timely"
PROJECT_NAME = "Timely"
WORKSPACE_NAME = "Wedo"

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARTIFACT_ROOT = os.path.join(REPO_ROOT, "e2e", "artifacts", "rbac_qa")
SIM_INPUT_BIN = os.path.join(tempfile.gettempdir(), "timely_rbac_sim_input")
OCR_BIN = os.path.join(tempfile.gettempdir(), "timely_rbac_ocr")

ACCOUNTS = [
    {
        "key": "Admin",
        "role_code": 45,
        "email": "timely@yopmail.com",
        "password": "Wedo@123",
    },
    {
        "key": "Manager",
        "role_code": 40,
        "email": "tarun.wedowebapps@yopmail.com",
        "password": "Wedo@123",
    },
    {
        "key": "TeamLead",
        "role_code": 30,
        "email": "kush.wedowebapps@yopmail.com",
        "password": "Wedo@123",
    },
    {
        "key": "Employee",
        "role_code": 25,
        "email": "mahendra.wedowebapps@yopmail.com",
        "password": "Wedo@123",
    },
]

# Expected permission matrix from QA spec & timely-fronted
EXPECTED = {
    "Admin": {
        "features": {
            "Work Items": "Allow",
            "Sprints": "Allow",
            "Modules": "Allow",
            "Views": "Allow",
            "Pages": "Allow",
        },
        "workspace_settings": {
            "General": "Full",
            "Members": "Full",
            "Department": "Full",
            "Export": "Full",
            "Integrations": "Full",
        },
        "project_settings": {
            "General": "Full",
            "Members": "Full",
            "Features": "Full",
            "States": "Full",
            "Labels": "Full",
            "Estimates": "Full",
            "Ticket Types": "Full",
            "Automations": "Full",
        },
    },
    "Manager": {
        "features": {
            "Work Items": "Allow",
            "Sprints": "Allow",
            "Modules": "Allow",
            "Views": "Allow",
            "Pages": "Allow",
        },
        "workspace_settings": {
            "General": "Full",
            "Members": "Full",
            "Department": "Full",
            "Export": "Full",
            "Integrations": "Full",
        },
        "project_settings": {
            "General": "Full",
            "Members": "Full",
            "Features": "Full",
            "States": "Full",
            "Labels": "Full",
            "Estimates": "Full",
            "Ticket Types": "Full",
            "Automations": "Full",
        },
    },
    "TeamLead": {
        "features": {
            "Work Items": "Allow",
            "Sprints": "Allow",
            "Modules": "Allow",
            "Views": "Allow",
            "Pages": "Allow",
        },
        "workspace_settings": {
            "General": "View Only",
            "Members": "Full",
            "Department": "No Access",
            "Export": "No Access",
            "Integrations": "Full",
        },
        "project_settings": {
            "General": "Full",
            "Members": "Full",
            "Features": "Full",
            "States": "Full",
            "Labels": "Full",
            "Estimates": "Full",
            "Ticket Types": "Full",
            "Automations": "No Access",
        },
    },
    "Employee": {
        "features": {
            "Work Items": "Allow",
            "Sprints": "Deny",
            "Modules": "Deny",
            "Views": "Allow",
            "Pages": "Allow",
        },
        "workspace_settings": {
            "General": "View Only",
            "Members": "View Only",
            "Department": "No Access",
            "Export": "No Access",
            "Integrations": "No Access",
        },
        "project_settings": {
            "General": "View Only",
            "Members": "View Only",
            "Features": "No Access",
            "States": "No Access",
            "Labels": "No Access",
            "Estimates": "No Access",
            "Ticket Types": "No Access",
            "Automations": "No Access",
        },
    },
}

SWIFT_OCR_SRC = r"""
import Foundation
import Vision
import AppKit

guard CommandLine.arguments.count >= 2 else { exit(1) }
let path = CommandLine.arguments[1]
guard let img = NSImage(contentsOfFile: path),
      let cgImg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
    fputs("Failed to load image\n", stderr)
    exit(2)
}

let req = VNRecognizeTextRequest()
req.recognitionLevel = .accurate
req.usesLanguageCorrection = false
let handler = VNImageRequestHandler(cgImage: cgImg, options: [:])
try handler.perform([req])

struct Item: Codable {
    let text: String
    let x: Double
    let y: Double
    let w: Double
    let h: Double
    let cx: Double
    let cy: Double
}

var out: [Item] = []
for obs in req.results ?? [] {
    guard let top = obs.topCandidates(1).first else { continue }
    let bb = obs.boundingBox
    let x = Double(bb.origin.x)
    let y = Double(1.0 - bb.origin.y - bb.size.height)
    let w = Double(bb.size.width)
    let h = Double(bb.size.height)
    out.append(Item(text: top.string, x: x, y: y, w: w, h: h, cx: x + w/2.0, cy: y + h/2.0))
}
out.sort { abs($0.y - $1.y) < 0.015 ? $0.x < $1.x : $0.y < $1.y }
let data = try JSONEncoder().encode(out)
print(String(data: data, encoding: .utf8)!)
"""

SWIFT_INPUT_SRC = r"""
import CoreGraphics
import Foundation

let args = CommandLine.arguments
func postMouse(_ type: CGEventType, _ point: CGPoint) {
    if let ev = CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: point, mouseButton: .left) {
        ev.setIntegerValueField(.mouseEventClickState, value: 1)
        ev.post(tap: .cghidEventTap)
    }
}

if args.count == 4 && args[1] == "tap" {
    guard let x = Double(args[2]), let y = Double(args[3]) else { exit(1) }
    let p = CGPoint(x: x, y: y)
    postMouse(.mouseMoved, p)
    usleep(60_000)
    postMouse(.leftMouseDown, p)
    usleep(120_000)
    postMouse(.leftMouseUp, p)
    exit(0)
}

if args.count == 7 && args[1] == "swipe" {
    guard let x1 = Double(args[2]), let y1 = Double(args[3]),
          let x2 = Double(args[4]), let y2 = Double(args[5]),
          let steps = Int(args[6]) else { exit(1) }
    let start = CGPoint(x: x1, y: y1)
    postMouse(.mouseMoved, start)
    usleep(50_000)
    postMouse(.leftMouseDown, start)
    usleep(50_000)
    let n = max(2, steps)
    for i in 1...n {
        let t = Double(i) / Double(n)
        let p = CGPoint(x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t)
        postMouse(.leftMouseDragged, p)
        usleep(20_000)
    }
    usleep(50_000)
    postMouse(.leftMouseUp, CGPoint(x: x2, y: y2))
    exit(0)
}

exit(1)
"""


@dataclass
class TestResult:
    role: str
    category: str
    item: str
    expected: str
    actual: str
    status: str  # PASS | FAIL | BLOCKED | NOT TESTED
    evidence: str = ""
    screenshot: str = ""


@dataclass
class OCRItem:
    text: str
    x: float
    y: float
    w: float
    h: float
    cx: float
    cy: float


def run(cmd: List[str], check: bool = True, input_text: Optional[str] = None) -> str:
    res = subprocess.run(
        cmd,
        input=input_text,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    if check and res.returncode != 0:
        raise RuntimeError(f"Command failed: {' '.join(cmd)}\n{res.stderr.strip()}")
    return res.stdout.strip()


def ensure_helpers() -> None:
    if not os.path.exists(SIM_INPUT_BIN):
        src = os.path.join(tempfile.gettempdir(), "timely_chat_sim_input.swift")
        with open(src, "w", encoding="utf-8") as f:
            f.write(SWIFT_INPUT_SRC)
        run(["swiftc", "-O", src, "-o", SIM_INPUT_BIN])
    if not os.path.exists(OCR_BIN):
        src = os.path.join(tempfile.gettempdir(), "timely_rbac_ocr.swift")
        with open(src, "w", encoding="utf-8") as f:
            f.write(SWIFT_OCR_SRC)
        run(["swiftc", "-O", src, "-o", OCR_BIN])


def get_booted_udid() -> str:
    out = run(["xcrun", "simctl", "list", "devices", "booted", "-j"])
    data = json.loads(out)
    for devs in data.get("devices", {}).values():
        for dev in devs:
            if dev.get("state") == "Booted":
                return dev["udid"]
    raise RuntimeError("No booted iOS Simulator found.")


def focus_simulator() -> None:
    run(["osascript", "-e", 'tell application "Simulator" to activate'])
    time.sleep(0.25)


def get_viewport() -> Tuple[float, float, float, float]:
    script = '''
tell application "System Events"
  tell process "Simulator"
    set elems to every UI element of window 1
    set bestArea to 0
    set bestPos to {0, 0}
    set bestSize to {0, 0}
    repeat with e in elems
      try
        set s to size of e
        set p to position of e
        set w to item 1 of s
        set h to item 2 of s
        if w > 250 and h > 450 then
          set area to w * h
          if area > bestArea then
            set bestArea to area
            set bestPos to p
            set bestSize to s
          end if
        end if
      end try
    end repeat
    if bestArea is 0 then
      set p to position of window 1
      set s to size of window 1
      return (item 1 of p as text) & "," & (item 2 of p as text) & "," & (item 1 of s as text) & "," & (item 2 of s as text)
    end if
    return (item 1 of bestPos as text) & "," & (item 2 of bestPos as text) & "," & (item 1 of bestSize as text) & "," & (item 2 of bestSize as text)
  end tell
end tell
'''
    raw = run(["osascript", "-e", script])
    parts = [float(x.strip()) for x in raw.split(",")]
    return parts[0], parts[1], parts[2], parts[3]


class SimDriver:
    def __init__(self, udid: str, out_dir: str):
        self.udid = udid
        self.out_dir = out_dir
        os.makedirs(out_dir, exist_ok=True)
        focus_simulator()
        self.vp = get_viewport()

    def set_role_dir(self, role: str) -> None:
        self.role_dir = os.path.join(self.out_dir, role)
        os.makedirs(self.role_dir, exist_ok=True)

    def logout_and_login(self):
        pass

    def tap(self, nx: float, ny: float, wait: float = 0.8) -> None:
        x, y, w, h = self.vp
        px = x + nx * w
        py = y + ny * h
        run([SIM_INPUT_BIN, "tap", f"{px:.1f}", f"{py:.1f}"])
        if wait > 0:
            time.sleep(wait)

    def log(self, msg: str) -> None:
        print(f"    {msg}", flush=True)

    def swipe(self, nx1: float, ny1: float, nx2: float, ny2: float, steps: int = 18, wait: float = 0.7) -> None:
        x, y, w, h = self.vp
        run([
            SIM_INPUT_BIN, "swipe",
            f"{x + nx1 * w:.1f}", f"{y + ny1 * h:.1f}",
            f"{x + nx2 * w:.1f}", f"{y + ny2 * h:.1f}",
            str(steps),
        ])
        if wait > 0:
            time.sleep(wait)

    def key_code(self, code: int, wait: float = 0.25) -> None:
        focus_simulator()
        run(["osascript", "-e", f'tell application "System Events" to key code {code}'])
        time.sleep(wait)

    def paste_text(self, text: str, wait: float = 0.35) -> None:
        run(["xcrun", "simctl", "pbcopy", self.udid], input_text=text)
        time.sleep(0.15)
        run(["osascript", "-e", 'tell application "System Events" to keystroke "a" using command down'])
        time.sleep(0.15)
        run(["osascript", "-e", 'tell application "System Events" to key code 51'])
        time.sleep(0.15)
        run(["osascript", "-e", 'tell application "System Events" to keystroke "v" using command down'])
        time.sleep(wait)

    def shot(self, name: str) -> str:
        path = os.path.join(self.role_dir, f"{name}.png")
        run(["xcrun", "simctl", "io", self.udid, "screenshot", path])
        return path

    def ocr(self, img_path: str) -> List[OCRItem]:
        raw = run([OCR_BIN, img_path])
        arr = json.loads(raw) if raw else []
        return [OCRItem(**it) for it in arr]

    def snap(self, name: str) -> Tuple[str, List[OCRItem]]:
        path = self.shot(name)
        return path, self.ocr(path)

    def find_text(
        self,
        items: List[OCRItem],
        needle: str,
        exact: bool = False,
        min_y: float = 0.0,
        max_y: float = 1.0,
        min_x: float = 0.0,
        max_x: float = 1.0,
    ) -> Optional[OCRItem]:
        n = needle.lower().strip()
        for it in items:
            if not (min_y <= it.cy <= max_y and min_x <= it.cx <= max_x):
                continue
            t = it.text.lower().strip()
            if exact:
                if t == n:
                    return it
            else:
                if n in t:
                    return it
        return None

    def has_text(
        self,
        items: List[OCRItem],
        needle: str,
        exact: bool = False,
        min_y: float = 0.0,
        max_y: float = 1.0,
    ) -> bool:
        return self.find_text(items, needle, exact=exact, min_y=min_y, max_y=max_y) is not None

    def tap_text(
        self,
        items: List[OCRItem],
        needle: str,
        exact: bool = False,
        min_y: float = 0.0,
        max_y: float = 1.0,
        wait: float = 1.0,
    ) -> bool:
        it = self.find_text(items, needle, exact=exact, min_y=min_y, max_y=max_y)
        if not it:
            return False
        self.tap(it.cx, it.cy, wait=wait)
        return True

    def all_texts(self, items: List[OCRItem]) -> str:
        return " | ".join(it.text for it in items)

    def relaunch_app(self, wait: float = 3.5) -> None:
        run(["xcrun", "simctl", "terminate", self.udid, BUNDLE_ID], check=False)
        time.sleep(0.5)
        run(["xcrun", "simctl", "launch", self.udid, BUNDLE_ID])
        time.sleep(wait)

    def go_back(self, wait: float = 0.8) -> None:
        # Exact CustomAppBar left back/close icon position on iPhone 17 Pro
        self.tap(0.066, 0.101, wait=wait)


def wait_for_any(sim: SimDriver, tag: str, needles: List[str], tries: int = 8, delay: float = 1.0) -> Tuple[str, List[OCRItem]]:
    for i in range(tries):
        p, items = sim.snap(tag)
        for n in needles:
            if sim.has_text(items, n):
                return p, items
        time.sleep(delay)
    return sim.snap(tag)


def goto_bottom_tab(sim: SimDriver, tab: str) -> Tuple[str, List[OCRItem]]:
    coords = {
        "Home": (0.172, 0.930),
        "Issues": (0.390, 0.930),
        "Chat": (0.609, 0.930),
        "Settings": (0.826, 0.930),
    }
    check_needles = {
        "Home": ["Ticket Overview", "Projects", "Overdue Tickets", "Good "],
        "Settings": ["Manage Account", "PROFILE SETTINGS", "WORKSPACE SETTINGS", "Logout"],
    }
    x, y = coords[tab]
    for attempt in range(3):
        sim.tap(x, y, wait=1.3)
        p, items = sim.snap(f"tab_{tab.lower()}_{attempt}")
        if any(sim.has_text(items, n) for n in check_needles.get(tab, [tab])):
            return p, items
    return sim.snap(f"tab_{tab.lower()}_final")


def ensure_logged_out(sim: SimDriver) -> None:
    p, items = wait_for_any(
        sim,
        "pre_logout_check",
        ["Sign In", "Email", "Get Started", "Continue", "Settings", "Projects", "Home"],
        tries=16,
        delay=1.0,
    )
    if sim.has_text(items, "Email") and sim.has_text(items, "Password"):
        sim.log("Already on Sign In screen")
        return
    if sim.has_text(items, "Get Started") or sim.has_text(items, "Continue"):
        if sim.tap_text(items, "Sign In", wait=1.2):
            return
    if sim.has_text(items, "Sign In", max_y=0.9) and not sim.has_text(items, "Settings", min_y=0.85):
        return
    sim.log("Navigating to Settings to logout...")
    goto_bottom_tab(sim, "Settings")
    for _ in range(3):
        sim.swipe(0.5, 0.78, 0.5, 0.25, wait=0.55)
    time.sleep(0.8)
    for attempt in range(3):
        p, items = sim.snap(f"settings_for_logout_{attempt}")
        logout_row = sim.find_text(items, "Logout", exact=True, min_y=0.3, max_y=0.88)
        if not logout_row:
            sim.swipe(0.5, 0.78, 0.5, 0.25, wait=0.7)
            continue
        sim.log(f"Tapping Logout row at ({logout_row.cx:.3f}, {logout_row.cy:.3f})")
        sim.tap(logout_row.cx, logout_row.cy, wait=1.1)
        p, sheet_items = sim.snap(f"logout_sheet_{attempt}")
        if sim.has_text(sheet_items, "Are you sure") or sim.has_text(sheet_items, "Cancel"):
            btn = sim.find_text(sheet_items, "Logout", exact=True, min_y=0.85, min_x=0.5)
            tx, ty = (btn.cx, btn.cy) if btn else (0.713, 0.913)
            sim.log(f"Confirming Logout at ({tx:.3f}, {ty:.3f})")
            sim.tap(tx, ty, wait=2.5)
            break
    p, items = wait_for_any(sim, "after_logout", ["Sign In", "Email", "Password"], tries=10, delay=1.0)
    sim.log(f"After logout screen: {sim.all_texts(items)[:100]}")


def login_as(sim: SimDriver, email: str, password: str) -> bool:
    p, items = wait_for_any(sim, "login_screen", ["Email", "Sign In"], tries=10, delay=1.0)
    if not sim.has_text(items, "Email"):
        if sim.has_text(items, "Sign In"):
            sim.tap_text(items, "Sign In", wait=1.2)
            p, items = sim.snap("login_screen")
    if not sim.has_text(items, "Email"):
        sim.log("Email input not visible on login screen")
        return False

    # Fill Email with OCR verification
    for _ in range(3):
        _, fresh = sim.snap("login_email_before")
        email_lbl = sim.find_text(fresh, "Email", max_y=0.55)
        sim.tap(0.35, (email_lbl.cy + 0.045) if email_lbl else 0.278, wait=0.7)
        sim.paste_text(email, wait=0.5)
        _, chk_items = sim.snap("login_email_check")
        if sim.has_text(chk_items, email.split("@")[0]):
            break
    else:
        sim.log("Failed to enter email into Email field")
        return False

    # Re-read screen after Email fill so Password y-coord is never stale (e.g. if validation error cleared)
    _, pwd_screen = sim.snap("login_pwd_before")
    pwd_lbl = sim.find_text(pwd_screen, "Password", max_y=0.65)
    sim.tap(0.35, (pwd_lbl.cy + 0.045) if pwd_lbl else 0.376, wait=0.9)
    sim.paste_text(password, wait=0.6)

    # Dismiss keyboard cleanly
    sim.tap(0.5, 0.14, wait=0.6)
    p, items = sim.snap("login_filled")
    if not sim.has_text(items, email.split("@")[0]):
        sim.log(f"Email disappeared after password entry! Refilling... ({sim.all_texts(items)[:80]})")
        email_lbl = sim.find_text(items, "Email", max_y=0.55)
        sim.tap(0.35, (email_lbl.cy + 0.045) if email_lbl else 0.278, wait=0.7)
        sim.paste_text(email, wait=0.5)
        sim.tap(0.5, 0.14, wait=0.5)
        p, items = sim.snap("login_filled_retry")

    # Tap Sign In button using fresh coordinates, retry tap if still idle on login screen
    btn = sim.find_text(items, "Sign In", exact=True, min_y=0.40, max_y=0.85)
    bx, by = (btn.cx, btn.cy) if btn else (0.497, 0.491)
    sim.log(f"Tapping Sign In at ({bx:.3f}, {by:.3f})")
    sim.tap(bx, by, wait=2.5)
    _, mid = sim.snap("login_after_tap1")
    if sim.has_text(mid, "Sign In", exact=True, min_y=0.40, max_y=0.85) and sim.has_text(mid, "Email"):
        btn2 = sim.find_text(mid, "Sign In", exact=True, min_y=0.40, max_y=0.85)
        if btn2:
            sim.log(f"Still on Sign In; tapping again at ({btn2.cx:.3f}, {btn2.cy:.3f})")
            sim.tap(btn2.cx, btn2.cy, wait=3.0)
    p, items = wait_for_any(
        sim,
        "post_login_home",
        ["Ticket Overview", "Worklogs", "Good Morning", "Good Afternoon", "Good Evening", "Manage Account"],
        tries=35,
        delay=1.5,
    )
    ok = any(sim.has_text(items, t) for t in ["Ticket Overview", "Worklogs", "Projects", "Good ", "Manage Account"])
    sim.log(f"Login result ok={ok} screen={sim.all_texts(items)[:90]}")
    return ok


def verify_logged_in_account(sim: SimDriver, expected_email: str) -> bool:
    goto_bottom_tab(sim, "Settings")
    # Scroll to top of Settings to read profile email
    sim.swipe(0.5, 0.30, 0.5, 0.85, wait=0.5)
    p, items = sim.snap("verify_account")
    matched = sim.has_text(items, expected_email.split("@")[0])
    sim.log(f"Account check for {expected_email}: matched={matched} texts={sim.all_texts(items)[:100]}")
    return matched


def switch_workspace_to(sim: SimDriver, ws_name: str) -> bool:
    for attempt in range(3):
        p, items = sim.snap(f"ws_check_{attempt}")
        # Match exact "Wedo" or "Wedo v" in header (NOT "WedoTest")
        header_items = [it for it in items if it.cy < 0.16 and it.cx < 0.65]
        header_text = " ".join(it.text for it in header_items)
        if ws_name in header_text.split() and "WedoTest" not in header_text:
            sim.log(f"Confirmed active workspace is {ws_name} (header='{header_text}')")
            return True
        sim.log(f"Switching workspace to {ws_name} (current header='{header_text}')...")
        sim.tap(0.24, 0.105, wait=1.3)
        p, sheet = sim.snap(f"ws_switcher_{attempt}")
        if not sim.has_text(sheet, "YOUR WORKSPACES") and not sim.has_text(sheet, "Workspace"):
            continue
        selected = False
        for _ in range(4):
            # Look strictly for exact workspace name "Wedo" in list body
            hit = None
            for it in sheet:
                if 0.22 <= it.cy <= 0.82 and it.cx <= 0.75:
                    clean = it.text.strip()
                    if clean == ws_name:
                        hit = it
                        break
            if hit:
                sim.log(f"Tapping workspace '{hit.text}' at ({hit.cx:.3f}, {hit.cy:.3f})")
                sim.tap(hit.cx, hit.cy, wait=4.0)
                selected = True
                break
            sim.swipe(0.5, 0.72, 0.5, 0.42, wait=0.7)
            p, sheet = sim.snap(f"ws_switcher_scroll_{attempt}")
        if not selected:
            sim.tap(0.5, 0.08, wait=0.7)
    p, items = sim.snap("ws_check_final")
    header_text = " ".join(it.text for it in items if it.cy < 0.16 and it.cx < 0.65)
    sim.log(f"Final workspace header='{header_text}'")
    return ws_name in header_text.split() and "WedoTest" not in header_text


def test_workspace_settings(sim: SimDriver, role: str, results: List[TestResult]) -> None:
    exp = EXPECTED[role]["workspace_settings"]

    # Go to Settings tab
    goto_bottom_tab(sim, "Settings")
    for _ in range(2):
        sim.swipe(0.5, 0.78, 0.5, 0.25, wait=0.6)
    time.sleep(0.6)
    p_menu, menu_items = sim.snap("ws_settings_menu")
    menu_text = sim.all_texts(menu_items)

    has_general = sim.has_text(menu_items, "General", min_y=0.15, max_y=0.85)
    has_members = sim.has_text(menu_items, "Members", min_y=0.15, max_y=0.85)
    has_exports = sim.has_text(menu_items, "Exports", min_y=0.15, max_y=0.85)
    has_dept = sim.has_text(menu_items, "Department", min_y=0.15, max_y=0.85)
    has_integ = sim.has_text(menu_items, "Integration", min_y=0.15, max_y=0.85)

    def open_row_and_wait(label: str, wait_needles: List[str], out_name: str) -> Tuple[str, List[OCRItem]]:
        for attempt in range(2):
            _, cur = sim.snap(f"ws_menu_before_{out_name}_{attempt}")
            hit = sim.find_text(cur, label, min_y=0.15, max_y=0.85)
            if hit:
                sim.tap(hit.cx, hit.cy, wait=1.8)
            p_res, res_items = sim.snap(out_name)
            if any(sim.has_text(res_items, n) for n in wait_needles):
                return p_res, res_items
        return sim.snap(out_name)

    # 1. General
    if has_general:
        p_gen, gen_items = open_row_and_wait("General", ["Workspace name", "Workspace URL", "Not authorized"], "ws_general")
        can_update = sim.has_text(gen_items, "Update workspace")
        can_delete = sim.has_text(gen_items, "Delete this workspace") or sim.has_text(gen_items, "Delete")
        has_leave = sim.has_text(gen_items, "Leave Workspace")
        if not can_update and not has_leave:
            sim.swipe(0.5, 0.78, 0.5, 0.25, wait=0.7)
            p_gen2, gen_items2 = sim.snap("ws_general_bottom")
            can_update = can_update or sim.has_text(gen_items2, "Update workspace")
            can_delete = can_delete or sim.has_text(gen_items2, "Delete this workspace") or sim.has_text(gen_items2, "Delete")
            has_leave = has_leave or sim.has_text(gen_items2, "Leave Workspace")
        actual = "Full" if (can_update and can_delete) else ("View Only" if sim.has_text(gen_items, "Workspace name") else "No Access")
        status = "PASS" if actual == exp["General"] else "FAIL"
        results.append(TestResult(
            role, "Workspace Settings", "General", exp["General"], actual, status,
            f"update_btn={can_update}, delete_card={can_delete}, leave_btn={has_leave}",
            p_gen,
        ))
        sim.go_back(0.9)
    else:
        actual = "No Access"
        results.append(TestResult(
            role, "Workspace Settings", "General", exp["General"], actual,
            "PASS" if actual == exp["General"] else "FAIL",
            f"General row absent in Settings menu: {menu_text[:180]}",
            p_menu,
        ))

    # 2. Members
    if has_members:
        p_mem, mem_items = open_row_and_wait("Members", ["Pending", "Members (", "Search", "You", "Not authorized"], "ws_members")
        has_pending_tab = sim.has_text(mem_items, "Pending", max_y=0.35)
        has_members_tab = sim.has_text(mem_items, "Members (", max_y=0.35)
        has_member_rows = sim.has_text(mem_items, "@") or sim.has_text(mem_items, "You")
        actual = "Full" if has_pending_tab else ("View Only" if has_member_rows else "No Access")
        status = "PASS" if actual == exp["Members"] else "FAIL"
        results.append(TestResult(
            role, "Workspace Settings", "Members", exp["Members"], actual, status,
            f"pending_tab={has_pending_tab}, members_tab={has_members_tab}, rows={has_member_rows}",
            p_mem,
        ))
        sim.go_back(0.9)
    else:
        actual = "No Access"
        results.append(TestResult(
            role, "Workspace Settings", "Members", exp["Members"], actual,
            "PASS" if actual == exp["Members"] else "FAIL",
            "Members row hidden in Settings menu",
            p_menu,
        ))

    # 3. Department (not implemented in mobile)
    results.append(TestResult(
        role, "Workspace Settings", "Department", exp["Department"],
        "Not Implemented" if not has_dept else "Visible",
        "BLOCKED",
        "No Workspace Departments screen exists in timely-mobile.",
        p_menu,
    ))

    # 4. Export
    if has_exports:
        p_exp, exp_items = open_row_and_wait("Exports", ["CSV", "Excel", "JSON", "Not authorized"], "ws_exports")
        has_export_btn = sim.has_text(exp_items, "Export", exact=True)
        has_formats = sim.has_text(exp_items, "CSV") and sim.has_text(exp_items, "Excel")
        actual = "Full" if (has_export_btn and has_formats) else ("View Only" if has_formats else "No Access")
        status = "PASS" if actual == exp["Export"] else "FAIL"
        results.append(TestResult(
            role, "Workspace Settings", "Export", exp["Export"], actual, status,
            f"export_btn={has_export_btn}, formats={has_formats}",
            p_exp,
        ))
        sim.go_back(0.9)
    else:
        actual = "No Access"
        results.append(TestResult(
            role, "Workspace Settings", "Export", exp["Export"], actual,
            "PASS" if actual == exp["Export"] else "FAIL",
            "Exports menu row hidden in Settings",
            p_menu,
        ))

    # 5. Integrations
    if has_integ:
        p_int, int_items = open_row_and_wait("Integrations", ["Slack", "GitHub", "Configure OAuth", "Not authorized"], "ws_integrations")
        has_oauth = sim.has_text(int_items, "Configure OAuth") or sim.has_text(int_items, "Slack")
        has_denied = sim.has_text(int_items, "don't have permission") or sim.has_text(int_items, "No access") or sim.has_text(int_items, "Not authorized")
        actual = "No Access" if has_denied else ("Full" if has_oauth else "View Only")
        status = "PASS" if actual == exp["Integrations"] else "FAIL"
        results.append(TestResult(
            role, "Workspace Settings", "Integrations", exp["Integrations"], actual, status,
            f"oauth_btn={has_oauth}, denied={has_denied}",
            p_int,
        ))
        sim.go_back(0.9)
    else:
        if exp["Integrations"] == "No Access":
            results.append(TestResult(
                role, "Workspace Settings", "Integrations", exp["Integrations"], "No Access", "PASS",
                "Integrations row hidden from Settings menu for restricted role.",
                p_menu,
            ))
        else:
            results.append(TestResult(
                role, "Workspace Settings", "Integrations", exp["Integrations"], "Not Linked", "FAIL",
                "IntegrationsScreen exists in RootNavigator but is not linked in SettingsHomeScreen.",
                p_menu,
            ))


def open_timely_project(sim: SimDriver) -> Tuple[bool, str, List[OCRItem]]:
    # Navigate to Home tab
    p, items = goto_bottom_tab(sim, "Home")
    # Scroll back to top if needed so Projects hub card is visible
    if not sim.has_text(items, "Projects", max_y=0.55):
        sim.swipe(0.5, 0.30, 0.5, 0.85, wait=0.6)
        sim.swipe(0.5, 0.30, 0.5, 0.85, wait=0.6)
        p, items = sim.snap("home_before_projects")
    # Tap Projects hub card
    if not sim.tap_text(items, "Projects", max_y=0.55, wait=2.0):
        sim.tap(0.5, 0.27, wait=2.0)

    p, items = wait_for_any(sim, "projects_list", ["Projects", PROJECT_NAME], tries=8, delay=1.0)
    # Scroll until Timely project is found (Manager has 30+ projects)
    for attempt in range(18):
        card = sim.find_text(items, PROJECT_NAME, exact=True, min_y=0.14, max_y=0.92)
        if card:
            sim.tap(card.cx, card.cy, wait=3.0)
            p_pd, pd_items = wait_for_any(sim, "project_detail_issues", ["Issues", "Modules", "Views", "Pages"], tries=10, delay=1.0)
            time.sleep(1.5)
            p_pd, pd_items = sim.snap("project_detail_issues_settled")
            return True, p_pd, pd_items
        sim.swipe(0.5, 0.80, 0.5, 0.25, wait=0.75)
        p, items = sim.snap(f"projects_scroll_{attempt}")
    return False, p, items


def test_project_features_and_settings(sim: SimDriver, role: str, results: List[TestResult]) -> None:
    exp_f = EXPECTED[role]["features"]
    exp_ps = EXPECTED[role]["project_settings"]

    ok, p_pd, pd_items = open_timely_project(sim)
    if not ok:
        for k, v in exp_f.items():
            results.append(TestResult(role, "Project Features", k, v, "Project Not Found", "BLOCKED", f"Could not open {PROJECT_NAME}", p_pd))
        for k, v in exp_ps.items():
            results.append(TestResult(role, "Project Settings", k, v, "Project Not Found", "BLOCKED", f"Could not open {PROJECT_NAME}", p_pd))
        return

    # Check bottom IssuesControlBar for "+ Issue"
    has_issue_btn = sim.has_text(pd_items, "Issue", min_y=0.88)
    has_cycles_tab = sim.has_text(pd_items, "Cycles", max_y=0.19) or sim.has_text(pd_items, "Sprints", max_y=0.19)
    has_modules_tab = sim.has_text(pd_items, "Modules", max_y=0.19)
    has_views_tab = sim.has_text(pd_items, "Views", max_y=0.19)
    has_pages_tab = sim.has_text(pd_items, "Pages", max_y=0.19)

    # 1. Work Items
    actual_wi = "Allow" if has_issue_btn else "Deny"
    results.append(TestResult(
        role, "Project Features", "Work Items", exp_f["Work Items"], actual_wi,
        "PASS" if actual_wi == exp_f["Work Items"] else "FAIL",
        f"bottom_bar_Issue_btn={has_issue_btn}",
        p_pd,
    ))

    # 2. Sprints / Cycles
    if has_cycles_tab:
        sim.tap_text(pd_items, "Cycles", max_y=0.19, wait=1.5)
        p_c, c_items = sim.snap("feature_cycles")
        can_add_cycle = sim.has_text(c_items, "Add Cycle") or sim.has_text(c_items, "Create Cycle")
        no_perm = sim.has_text(c_items, "No permission")
        actual_c = "Allow" if can_add_cycle else ("Deny" if no_perm else "Unknown")
        results.append(TestResult(
            role, "Project Features", "Sprints", exp_f["Sprints"], actual_c,
            "PASS" if actual_c == exp_f["Sprints"] else "FAIL",
            f"add_cycle={can_add_cycle}, no_perm={no_perm}",
            p_c,
        ))
    else:
        results.append(TestResult(
            role, "Project Features", "Sprints", exp_f["Sprints"], "Tab Disabled",
            "BLOCKED",
            "Cycles tab is commented out in ProjectDetailScreen.tsx:88.",
            p_pd,
        ))

    # 3. Modules
    if has_modules_tab:
        sim.tap_text(pd_items, "Modules", max_y=0.19, wait=1.6)
        p_mod, mod_items = sim.snap("feature_modules")
        can_add_mod = sim.has_text(mod_items, "Add Module") or sim.has_text(mod_items, "Create Module")
        no_perm_mod = sim.has_text(mod_items, "No permission")
        has_mod_items = not sim.has_text(mod_items, "smaller, focused projects")
        if no_perm_mod:
            actual_mod = "Deny"
        elif can_add_mod:
            actual_mod = "Allow"
        elif has_mod_items:
            actual_mod = "ListOnly(CheckCode)"
        else:
            actual_mod = "Deny"
        status_mod = (
            "PASS" if actual_mod == exp_f["Modules"]
            else ("BLOCKED" if actual_mod == "ListOnly(CheckCode)" else "FAIL")
        )
        results.append(TestResult(
            role, "Project Features", "Modules", exp_f["Modules"], actual_mod, status_mod,
            f"add_module={can_add_mod}, no_perm={no_perm_mod}, has_existing_list={has_mod_items}",
            p_mod,
        ))
    else:
        results.append(TestResult(role, "Project Features", "Modules", exp_f["Modules"], "Tab Hidden", "BLOCKED", "Modules tab not visible", p_pd))

    # 4. Views
    if has_views_tab:
        sim.tap_text(pd_items, "Views", max_y=0.19, wait=1.6)
        p_v, v_items = sim.snap("feature_views")
        # Check if CreateView FAB opens CreateView when tapped at bottom-right (0.87, 0.90)
        has_create_view_empty = sim.has_text(v_items, "Create View")
        sim.tap(0.87, 0.90, wait=1.2)
        p_cv, cv_items = sim.snap("feature_views_create_attempt")
        opened_create_view = sim.has_text(cv_items, "View Name") or (sim.has_text(cv_items, "Create View") and not sim.has_text(cv_items, "No views yet"))
        if opened_create_view:
            actual_v = "Allow"
            sim.go_back(0.8)
        elif has_create_view_empty:
            actual_v = "Allow"
        else:
            actual_v = "Deny"
        results.append(TestResult(
            role, "Project Features", "Views", exp_f["Views"], actual_v,
            "PASS" if actual_v == exp_f["Views"] else "FAIL",
            f"fab_opened_create_view={opened_create_view}, empty_cta={has_create_view_empty}",
            p_cv if opened_create_view else p_v,
        ))
    else:
        results.append(TestResult(role, "Project Features", "Views", exp_f["Views"], "Tab Hidden", "BLOCKED", "Views tab not visible", p_pd))

    # 5. Pages
    if has_pages_tab:
        p_tmp, tmp_items = sim.snap("before_pages_tab")
        sim.tap_text(tmp_items, "Pages", max_y=0.19, wait=1.6)
        p_pg, pg_items = sim.snap("feature_pages")
        has_create_page_empty = sim.has_text(pg_items, "Create Page")
        sim.tap(0.87, 0.90, wait=1.2)
        p_cp, cp_items = sim.snap("feature_pages_create_attempt")
        opened_create_page = sim.has_text(cp_items, "Page Title") or (sim.has_text(cp_items, "Create Page") and not sim.has_text(cp_items, "No pages yet"))
        if opened_create_page:
            actual_pg = "Allow"
            sim.go_back(0.8)
        elif has_create_page_empty:
            actual_pg = "Allow"
        else:
            actual_pg = "Deny"
        results.append(TestResult(
            role, "Project Features", "Pages", exp_f["Pages"], actual_pg,
            "PASS" if actual_pg == exp_f["Pages"] else "FAIL",
            f"fab_opened_create_page={opened_create_page}, empty_cta={has_create_page_empty}",
            p_cp if opened_create_page else p_pg,
        ))
    else:
        results.append(TestResult(role, "Project Features", "Pages", exp_f["Pages"], "Tab Hidden", "BLOCKED", "Pages tab not visible", p_pd))

    # Test Project Settings by tapping the Settings gear icon in top-right (0.932, 0.101)
    sim.tap(0.932, 0.101, wait=1.6)
    p_ps, ps_items = sim.snap("project_settings_entry")
    in_settings = sim.has_text(ps_items, "Settings", exact=True, max_y=0.13)
    if not in_settings:
        # Gear icon hidden or blocked
        for k, v in exp_ps.items():
            actual = "No Access"
            results.append(TestResult(
                role, "Project Settings", k, v, actual,
                "PASS" if actual == v else "FAIL",
                "Settings gear icon not accessible in ProjectDetailScreen header",
                p_ps,
            ))
        sim.go_back(0.7)
        return

    # Check Project Settings General tab
    has_update_proj = False
    has_delete_proj = False
    for _ in range(3):
        sim.swipe(0.5, 0.78, 0.5, 0.25, wait=0.5)
    p_psg, psg_items = sim.snap("ps_general_bottom")
    has_update_proj = sim.has_text(psg_items, "Update Project")
    has_delete_proj = sim.has_text(psg_items, "Delete Project")
    has_leave_proj = sim.has_text(psg_items, "Leave Project")
    actual_psg = "Full" if (has_update_proj and has_delete_proj) else ("View Only" if sim.has_text(psg_items, "Leave Project") or sim.has_text(psg_items, "Public Project") else "No Access")
    results.append(TestResult(
        role, "Project Settings", "General", exp_ps["General"], actual_psg,
        "PASS" if actual_psg == exp_ps["General"] else "FAIL",
        f"update_btn={has_update_proj}, delete_btn={has_delete_proj}, leave_btn={has_leave_proj}",
        p_psg,
    ))

    # Scroll back up to inspect tab bar
    for _ in range(3):
        sim.swipe(0.5, 0.28, 0.5, 0.80, wait=0.45)
    p_tabs, tabs_items = sim.snap("ps_tabs_1")

    def find_and_open_ps_tab(tab_label: str) -> Tuple[bool, str, List[OCRItem]]:
        # Scroll tab bar right to find tab, then back left
        for step in range(4):
            pt, ti = sim.snap(f"ps_tab_scan_{tab_label}_{step}")
            hit = sim.find_text(ti, tab_label, exact=False, min_y=0.12, max_y=0.20)
            if hit:
                sim.tap(hit.cx, hit.cy, wait=1.4)
                return True, *sim.snap(f"ps_tab_{tab_label.lower()}")
            sim.swipe(0.85, 0.157, 0.15, 0.157, steps=12, wait=0.65)
        for _ in range(4):
            sim.swipe(0.15, 0.157, 0.85, 0.157, steps=12, wait=0.5)
        return False, *sim.snap(f"ps_tab_missing_{tab_label.lower()}")

    # Members
    ok_m, pm, m_items = find_and_open_ps_tab("Members")
    if ok_m:
        # Tap bottom-right FAB to check if Add Workspace Member sheet opens
        sim.tap(0.87, 0.90, wait=1.0)
        p_add, add_items = sim.snap("ps_members_fab")
        can_add = sim.has_text(add_items, "Add Workspace Member") or sim.has_text(add_items, "already in this project")
        if can_add:
            sim.tap(0.5, 0.15, wait=0.6)  # dismiss sheet
        actual_pm = "Full" if can_add else "View Only"
        results.append(TestResult(
            role, "Project Settings", "Members", exp_ps["Members"], actual_pm,
            "PASS" if actual_pm == exp_ps["Members"] else "FAIL",
            f"tab_visible=True, add_member_fab={can_add}",
            p_add if can_add else pm,
        ))
    else:
        results.append(TestResult(
            role, "Project Settings", "Members", exp_ps["Members"], "No Access",
            "PASS" if exp_ps["Members"] == "No Access" else "FAIL",
            "Members tab not visible in Project Settings",
            pm,
        ))

    # Features
    ok_f, pf, f_items = find_and_open_ps_tab("Features")
    if ok_f:
        has_cycles_lbl = sim.has_text(f_items, "Cycles")
        has_modules_lbl = sim.has_text(f_items, "Modules")
        # Try toggling first switch and check for warning toast "Only Admins"
        sim.tap(0.87, 0.27, wait=0.7)
        p_ft, ft_items = sim.snap("ps_features_toggle")
        blocked_toast = sim.has_text(ft_items, "Only Admins") or sim.has_text(ft_items, "permission")
        if blocked_toast:
            actual_pf = "View Only (Blocked Toast)"
        else:
            # Toggle back to avoid mutating project config!
            sim.tap(0.87, 0.27, wait=0.7)
            actual_pf = "Full"
        results.append(TestResult(
            role, "Project Settings", "Features", exp_ps["Features"], actual_pf,
            "PASS" if actual_pf == exp_ps["Features"] else "FAIL",
            f"tab_visible=True, cycles={has_cycles_lbl}, modules={has_modules_lbl}, blocked_toast={blocked_toast}",
            p_ft,
        ))
    else:
        results.append(TestResult(
            role, "Project Settings", "Features", exp_ps["Features"], "No Access",
            "PASS" if exp_ps["Features"] == "No Access" else "FAIL",
            "Features tab not visible in Project Settings",
            pf,
        ))

    # States
    ok_s, ps_, s_items = find_and_open_ps_tab("States")
    if ok_s:
        has_set_default = sim.has_text(s_items, "Set default") or sim.has_text(s_items, "Default")
        actual_s = "Full" if has_set_default else "View Only"
        results.append(TestResult(
            role, "Project Settings", "States", exp_ps["States"], actual_s,
            "PASS" if actual_s == exp_ps["States"] else "FAIL",
            f"tab_visible=True, default_controls={has_set_default}",
            ps_,
        ))
    else:
        results.append(TestResult(
            role, "Project Settings", "States", exp_ps["States"], "No Access",
            "PASS" if exp_ps["States"] == "No Access" else "FAIL",
            "States tab not visible in Project Settings",
            ps_,
        ))

    # Labels
    ok_l, pl, l_items = find_and_open_ps_tab("Labels")
    if ok_l:
        sim.tap(0.87, 0.90, wait=1.0)
        p_cl, cl_items = sim.snap("ps_labels_fab")
        opened_create_lbl = sim.has_text(cl_items, "Create Label") or sim.has_text(cl_items, "Label Name")
        if opened_create_lbl:
            sim.go_back(0.7)
        actual_l = "Full" if opened_create_lbl else "View Only"
        results.append(TestResult(
            role, "Project Settings", "Labels", exp_ps["Labels"], actual_l,
            "PASS" if actual_l == exp_ps["Labels"] else "FAIL",
            f"tab_visible=True, create_label_fab={opened_create_lbl}",
            p_cl if opened_create_lbl else pl,
        ))
    else:
        results.append(TestResult(
            role, "Project Settings", "Labels", exp_ps["Labels"], "No Access",
            "PASS" if exp_ps["Labels"] == "No Access" else "FAIL",
            "Labels tab not visible in Project Settings",
            pl,
        ))

    # Estimates
    ok_e, pe, e_items = find_and_open_ps_tab("Estimates")
    if ok_e:
        has_use_or_disable = sim.has_text(e_items, "Disable Estimate") or sim.has_text(e_items, "Use") or sim.has_text(e_items, "Active")
        sim.tap(0.87, 0.90, wait=1.0)
        p_ce, ce_items = sim.snap("ps_estimates_fab")
        opened_create_est = sim.has_text(ce_items, "Create Estimate") or sim.has_text(ce_items, "Estimate Points")
        if opened_create_est:
            sim.tap(0.27, 0.91, wait=0.6)  # Cancel
        actual_e = "Full" if opened_create_est else ("View Only" if has_use_or_disable else "No Access")
        results.append(TestResult(
            role, "Project Settings", "Estimates", exp_ps["Estimates"], actual_e,
            "PASS" if actual_e == exp_ps["Estimates"] else "FAIL",
            f"tab_visible=True, create_est_fab={opened_create_est}",
            p_ce if opened_create_est else pe,
        ))
    else:
        results.append(TestResult(
            role, "Project Settings", "Estimates", exp_ps["Estimates"], "No Access",
            "PASS" if exp_ps["Estimates"] == "No Access" else "FAIL",
            "Estimates tab not visible in Project Settings",
            pe,
        ))

    # Ticket Types (not implemented in mobile ProjectSettingsHubScreen)
    results.append(TestResult(
        role, "Project Settings", "Ticket Types", exp_ps["Ticket Types"], "Not Implemented", "BLOCKED",
        "No Ticket Types settings tab/screen exists in timely-mobile ProjectSettingsHubScreen.",
        p_tabs,
    ))

    # Automations
    ok_a, pa, a_items = find_and_open_ps_tab("Automations")
    if ok_a:
        has_auto = sim.has_text(a_items, "Auto-close") or sim.has_text(a_items, "Auto-archive")
        actual_a = "Full" if has_auto else "No Access"
        results.append(TestResult(
            role, "Project Settings", "Automations", exp_ps["Automations"], actual_a,
            "PASS" if actual_a == exp_ps["Automations"] else "FAIL",
            f"tab_visible=True, auto_cards={has_auto}",
            pa,
        ))
    else:
        results.append(TestResult(
            role, "Project Settings", "Automations", exp_ps["Automations"], "No Access",
            "PASS" if exp_ps["Automations"] == "No Access" else "FAIL",
            "Automations tab not visible in Project Settings",
            pa,
        ))

    # Close ProjectSettings, ProjectDetail, and ProjectsScreen to return cleanly to HomeTabs
    sim.go_back(0.7)  # ProjectSettings -> ProjectDetail
    sim.go_back(0.7)  # ProjectDetail -> ProjectsScreen
    sim.go_back(0.7)  # ProjectsScreen -> HomeTabs


def summarize(results: List[TestResult], phase: str, out_dir: str) -> None:
    counts = {"PASS": 0, "FAIL": 0, "BLOCKED": 0, "NOT TESTED": 0}
    for r in results:
        counts[r.status] = counts.get(r.status, 0) + 1

    # Add Intern NOT TESTED entries
    intern_items = (
        [("Project Features", k, v) for k, v in {
            "Work Items": "Allow", "Sprints": "Deny", "Modules": "Deny", "Views": "Deny", "Pages": "Allow"
        }.items()]
        + [("Workspace Settings", k, v) for k, v in {
            "General": "No Access", "Members": "No Access", "Department": "No Access", "Export": "No Access", "Integrations": "No Access"
        }.items()]
        + [("Project Settings", k, v) for k, v in {
            "General": "No Access", "Members": "No Access", "Features": "No Access", "States": "No Access",
            "Labels": "No Access", "Estimates": "No Access", "Ticket Types": "No Access", "Automations": "No Access"
        }.items()]
    )
    all_results = list(results)
    for cat, item, exp in intern_items:
        all_results.append(TestResult("Intern", cat, item, exp, "Not Executed", "NOT TESTED", "No Intern credentials exist in test workspaces."))
        counts["NOT TESTED"] += 1

    json_path = os.path.join(out_dir, f"rbac_results_{phase}.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump({"phase": phase, "counts": counts, "results": [asdict(r) for r in all_results]}, f, indent=2)

    print("\n" + "=" * 78)
    print(f"TIMELY MOBILE RBAC E2E QA SUMMARY ({phase})")
    print("=" * 78)
    print(f"Total: {len(all_results)} | PASS: {counts['PASS']} | FAIL: {counts['FAIL']} | BLOCKED: {counts['BLOCKED']} | NOT TESTED: {counts['NOT TESTED']}")
    print("-" * 78)
    for r in results:
        mark = r.status
        print(f"[{mark:10s}] {r.role:8s} | {r.category:18s} | {r.item:12s} | exp={r.expected:9s} | act={r.actual:20s} | {r.evidence}")
    print(f"\nSaved JSON report: {json_path}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--phase", default="baseline")
    parser.add_argument("--roles", default="Admin,Manager,TeamLead,Employee")
    args = parser.parse_args()

    wanted = [r.strip() for r in args.roles.split(",") if r.strip()]
    ensure_helpers()
    udid = get_booted_udid()
    out_dir = os.path.join(ARTIFACT_ROOT, args.phase)
    sim = SimDriver(udid, out_dir)
    results: List[TestResult] = []

    for idx, acc in enumerate(ACCOUNTS):
        if acc["key"] not in wanted:
            continue
        role = acc["key"]
        print(f"\n>>> Testing role: {role} ({acc['email']})", flush=True)
        sim.set_role_dir(role)
        sim.vp = get_viewport()
        if idx == 0:
            focus_simulator()
        ensure_logged_out(sim)
        logged_in = login_as(sim, acc["email"], acc["password"])
        if not logged_in:
            print(f"!!! FAILED to login as {role}", flush=True)
            results.append(TestResult(role, "Auth", "Login", "Success", "Failed", "BLOCKED", f"Could not log in as {acc['email']}"))
            continue
        # Wait briefly if we accidentally land on another account
        if not verify_logged_in_account(sim, acc["email"]):
            sim.log("Logged-in email mismatch, logging out and retrying login once...")
            ensure_logged_out(sim)
            if not login_as(sim, acc["email"], acc["password"]):
                results.append(TestResult(role, "Auth", "Login", "Success", "Failed", "BLOCKED", f"Could not log in as {acc['email']}"))
                continue
        if not switch_workspace_to(sim, WORKSPACE_NAME):
            results.append(TestResult(role, "Workspace", "Switch", WORKSPACE_NAME, "Failed", "BLOCKED", f"Could not switch to {WORKSPACE_NAME}"))
            continue
        test_workspace_settings(sim, role, results)
        test_project_features_and_settings(sim, role, results)

    summarize(results, args.phase, out_dir)


if __name__ == "__main__":
    main()
