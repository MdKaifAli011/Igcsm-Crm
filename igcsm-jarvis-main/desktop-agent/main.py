import io
import json
import os
import subprocess
import time
import webbrowser
from pathlib import Path
from typing import Any

import pyautogui
import pygetwindow as gw
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel

load_dotenv()
backend_env = Path(__file__).resolve().parent.parent / "backend" / ".env"
if backend_env.exists():
    load_dotenv(dotenv_path=backend_env, override=False)

pyautogui.FAILSAFE = True
pyautogui.PAUSE = 0.08

app = FastAPI(title="IGCSM Jarvis Desktop Agent")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

STOP_REQUESTED = False
DESKTOP_HISTORY: list[str] = []

SAFE_APPS = {
    "chrome": {"exe": "chrome", "titles": ["google chrome", "chrome"]},
    "google chrome": {"exe": "chrome", "titles": ["google chrome", "chrome"]},
    "notepad": {"exe": "notepad", "titles": ["notepad"]},
    "calculator": {"exe": "calc", "titles": ["calculator"]},
    "calc": {"exe": "calc", "titles": ["calculator"]},
    "explorer": {"exe": "explorer", "titles": ["file explorer", "explorer"]},
    "file explorer": {"exe": "explorer", "titles": ["file explorer", "explorer"]},
    "file manager": {"exe": "explorer", "titles": ["file explorer", "explorer"]},
    "vs code": {"exe": "code", "titles": ["visual studio code"]},
    "vscode": {"exe": "code", "titles": ["visual studio code"]},
    "excel": {"exe": "excel", "titles": ["excel"]},
    "word": {"exe": "winword", "titles": ["word"]},
    "paint": {"exe": "mspaint", "titles": ["paint"]},
}

DANGEROUS_KEYWORDS = [
    "delete",
    "remove",
    "rm ",
    "rmdir",
    "format",
    "shutdown",
    "restart",
    "reboot",
    "regedit",
]


class CommandRequest(BaseModel):
    command: str
    user_name: str = "Kaif"
    use_vision: bool = True


def get_ai_client():
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return None
    return genai.Client(api_key=api_key)


def is_dangerous_command(command: str) -> bool:
    lower = command.lower()
    return any(word in lower for word in DANGEROUS_KEYWORDS)


def remember_turn(command: str, actions: list[str], reply: str):
    DESKTOP_HISTORY.append(f"Kaif: '{command}' -> Actions: {actions} -> Reply: '{reply}'")
    if len(DESKTOP_HISTORY) > 10:
        del DESKTOP_HISTORY[0]


def focus_existing_window(title_hints: list[str]) -> bool:
    try:
        for win in gw.getAllWindows():
            title = (win.title or "").lower()
            if not title:
                continue
            if any(hint in title for hint in title_hints):
                if win.isMinimized:
                    win.restore()
                win.activate()
                time.sleep(0.35)
                return True
    except Exception:
        pass
    return False


def open_url_in_active_browser(url: str) -> str:
    # Prefer currently open Chrome window, then Edge, never force-switch browsers
    if focus_existing_window(["google chrome", "chrome"]):
        pyautogui.hotkey("ctrl", "t")
        time.sleep(0.3)
        pyautogui.write(url, interval=0.01)
        pyautogui.press("enter")
        return f"chrome_new_tab:{url}"

    if focus_existing_window(["microsoft edge", "edge"]):
        pyautogui.hotkey("ctrl", "t")
        time.sleep(0.3)
        pyautogui.write(url, interval=0.01)
        pyautogui.press("enter")
        return f"edge_new_tab:{url}"

    subprocess.Popen(f'start chrome "{url}"', shell=True)
    time.sleep(1.2)
    return f"launched_chrome:{url}"


def focus_or_open_app(app_name: str) -> str:
    key = app_name.lower().strip()
    app_info = SAFE_APPS.get(key)

    if app_info:
        if focus_existing_window(app_info["titles"]):
            return f"focused_existing:{key}"
        subprocess.Popen(f"start {app_info['exe']}", shell=True)
        time.sleep(1.3)
        focus_existing_window(app_info["titles"])
        return f"opened:{app_info['exe']}"

    # Any other Windows software: check existing window first, else Windows Search
    if focus_existing_window([key]):
        return f"focused_existing:{key}"

    pyautogui.press("win")
    time.sleep(0.4)
    pyautogui.write(key, interval=0.02)
    time.sleep(0.5)
    pyautogui.press("enter")
    time.sleep(1.3)
    return f"launched_via_start:{key}"


def is_multi_step_command(command: str) -> bool:
    lower = command.lower()
    multi_markers = [
        "usme",
        "isme",
        "phir",
        "fir",
        "uske baad",
        "click",
        "profile",
        "user",
        "choose",
        "select",
        "dikhenge",
        "dikhega",
        "andar",
        " aur ",
        " and ",
        " then ",
        "type",
        "likho",
        "count",
        "equal",
        "search",
        "+",
        "-",
        "*",
        "/",
    ]
    return any(m in lower for m in multi_markers) or len(command.split()) > 6


def try_fast_action(command: str) -> dict[str, Any] | None:
    if is_multi_step_command(command):
        return None

    lower = command.lower().strip()

    if "new tab" in lower or "naya tab" in lower:
        pyautogui.hotkey("ctrl", "t")
        return {"mode": "fast", "message": "Naya tab khol diya hai.", "actions": ["hotkey:ctrl+t"]}

    if "close tab" in lower or "tab band" in lower:
        pyautogui.hotkey("ctrl", "w")
        return {"mode": "fast", "message": "Tab band kar diya hai.", "actions": ["hotkey:ctrl+w"]}

    if "scroll down" in lower or "neeche scroll" in lower or "niche scroll" in lower:
        pyautogui.scroll(-600)
        return {"mode": "fast", "message": "Neeche scroll kar diya.", "actions": ["scroll:-600"]}

    if "scroll up" in lower or "upar scroll" in lower:
        pyautogui.scroll(600)
        return {"mode": "fast", "message": "Upar scroll kar diya.", "actions": ["scroll:600"]}

    if "screenshot" in lower:
        shots_dir = Path(__file__).resolve().parent / "screenshots"
        shots_dir.mkdir(exist_ok=True)
        out_path = shots_dir / f"shot_{int(time.time())}.png"
        pyautogui.screenshot(str(out_path))
        return {
            "mode": "fast",
            "message": f"Screenshot {out_path.name} save kar diya.",
            "actions": ["screenshot"],
        }

    if "minimize all" in lower or "show desktop" in lower:
        pyautogui.hotkey("win", "d")
        return {"mode": "fast", "message": "Sab windows minimize kar di.", "actions": ["hotkey:win+d"]}

    if "volume up" in lower or "awaaz badha" in lower:
        for _ in range(4):
            pyautogui.press("volumeup")
        return {"mode": "fast", "message": "Awaaz badha di.", "actions": ["volumeup"]}

    if "volume down" in lower or "awaaz kam" in lower:
        for _ in range(4):
            pyautogui.press("volumedown")
        return {"mode": "fast", "message": "Awaaz kam kar di.", "actions": ["volumedown"]}

    if "mute" in lower:
        pyautogui.press("volumemute")
        return {"mode": "fast", "message": "Audio mute toggle kar diya.", "actions": ["volumemute"]}

    if ("open" in lower or "kholo" in lower) and (
        ".com" in lower or ".in" in lower or ".org" in lower or "http" in lower
    ):
        for token in command.split():
            cleaned = token.strip(",.!?\"'")
            if any(ext in cleaned.lower() for ext in [".com", ".in", ".org", "http"]):
                url = cleaned if cleaned.startswith("http") else f"https://{cleaned}"
                res = open_url_in_active_browser(url)
                return {
                    "mode": "fast",
                    "message": f"{url} open kar diya hai.",
                    "actions": [res],
                }

    if "open" in lower or "kholo" in lower or "chalu" in lower:
        for app_key in SAFE_APPS:
            if app_key in lower:
                res = focus_or_open_app(app_key)
                return {
                    "mode": "fast",
                    "message": f"{app_key} open kar diya.",
                    "actions": [res],
                }

    return None


def capture_compressed_screenshot() -> tuple[bytes, int, int]:
    screen_w, screen_h = pyautogui.size()
    screenshot = pyautogui.screenshot()
    screenshot.thumbnail((1280, 720))
    buf = io.BytesIO()
    screenshot.convert("RGB").save(buf, format="JPEG", quality=70)
    return buf.getvalue(), screen_w, screen_h


def is_messaging_context(command: str) -> bool:
    lower = command.lower()
    return any(
        w in lower
        for w in ["whatsapp", "telegram", "message", "msg", "dm", "instagram", "chat", "mail", "email"]
    )


def has_explicit_send_permission(command: str) -> bool:
    lower = command.lower()
    return any(
        w in lower
        for w in ["confirm send", "bhej do", "send now", "send kar do", "send kardo"]
    )


def execute_single_action(
    act: dict[str, Any],
    screen_w: int,
    screen_h: int,
    allow_send_enter: bool = True,
) -> str:
    t = act.get("type")
    if t == "open_app":
        app_name = str(act.get("app", "")).strip()
        if not app_name:
            return "noop"
        return focus_or_open_app(app_name)
    if t == "click":
        px = int((float(act.get("x", 500)) / 1000.0) * screen_w)
        py = int((float(act.get("y", 500)) / 1000.0) * screen_h)
        pyautogui.click(px, py)
        time.sleep(0.5)
        return f"click({px},{py})"
    if t == "double_click":
        px = int((float(act.get("x", 500)) / 1000.0) * screen_w)
        py = int((float(act.get("y", 500)) / 1000.0) * screen_h)
        pyautogui.doubleClick(px, py)
        time.sleep(0.5)
        return f"double_click({px},{py})"
    if t == "type_text":
        pyautogui.write(str(act.get("text", "")), interval=0.02)
        if act.get("press_enter") and allow_send_enter:
            pyautogui.press("enter")
            time.sleep(0.6)
        return f"type_text:{act.get('text', '')}"
    if t == "press":
        key = str(act.get("key", "enter")).lower()
        if key == "enter" and not allow_send_enter:
            return "blocked_enter_for_safety"
        pyautogui.press(key)
        time.sleep(0.4)
        return f"press:{key}"
    if t == "hotkey":
        keys = act.get("keys", [])
        if keys:
            pyautogui.hotkey(*keys)
            time.sleep(0.5)
            return f"hotkey:{'+'.join(keys)}"
    if t == "scroll":
        pyautogui.scroll(int(act.get("amount", -500)))
        return "scroll"
    if t == "open_url":
        res = open_url_in_active_browser(str(act.get("url", "")))
        time.sleep(0.8)
        return res
    if t == "wait":
        time.sleep(min(float(act.get("seconds", 1)), 2.0))
        return "wait"
    return "noop"


def run_vision_loop(command: str, user_name: str) -> dict[str, Any]:
    client = get_ai_client()
    if not client:
        return {
            "mode": "error",
            "message": f"{user_name}, GEMINI_API_KEY missing hai desktop-agent me.",
            "actions": [],
        }

    system_prompt = (
        "You are Jarvis, Kaif's Windows Desktop Automation Agent (PyAutoGUI). "
        "Look at the CURRENT screenshot and decide the SINGLE NEXT action to complete Kaif's goal. "
        'Return ONLY valid JSON: {"done": true|false, "reply": "short spoken status", "action": {...} or null}. '
        "Allowed action objects:\n"
        '- {"type":"open_app","app":"chrome|notepad|calculator|file explorer|vs code|excel|word|<any app name>"} (automatically focuses existing window if already open!)\n'
        '- {"type":"click","x":0-1000,"y":0-1000}\n'
        '- {"type":"double_click","x":0-1000,"y":0-1000}\n'
        '- {"type":"type_text","text":"...","press_enter":true|false}\n'
        '- {"type":"press","key":"enter|tab|escape|backspace|space"}\n'
        '- {"type":"hotkey","keys":["ctrl","t"]} (ctrl+t new tab, ctrl+l address bar, ctrl+e explorer search)\n'
        '- {"type":"scroll","amount":-500}\n'
        '- {"type":"open_url","url":"https://..."}\n'
        "CRITICAL RULES:\n"
        "1. NEVER call open_app again if the app is already open/focused on screen or in Completed actions.\n"
        "2. For Calculator math (like 3 + 5 =), once Calculator is open/focused, just use type_text '3+5=' (no need to click buttons one by one!).\n"
        "3. For File Explorer file search, once Explorer is open, use hotkey ['ctrl','e'] then type_text with press_enter=true.\n"
        "4. NEVER type into an existing website chat box (like ChatGPT/Gemini) unless Kaif explicitly asked.\n"
        "5. WHATSAPP / MESSAGING SAFETY: NEVER click the bottom message input box (y > 800) and NEVER press Enter to send a message unless Kaif explicitly says 'bhej do' or 'confirm send'. To search a contact on WhatsApp Web, ONLY click the top-left Search bar (around x=160, y=145). If the exact requested contact name is NOT visible in results, STOP and set done=true telling Kaif the contact wasn't found—NEVER click a different person's name!\n"
        "6. Do ONE step at a time. When the goal is visibly complete on screen, set done=true and action=null."
    )

    allow_send_enter = not is_messaging_context(command) or has_explicit_send_permission(command)

    models = [
        os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        "gemini-3.1-flash-lite",
        "gemini-3.6-flash",
    ]
    executed = []
    final_reply = "Ho gaya."
    recent_mem = "\n".join(DESKTOP_HISTORY[-5:]) if DESKTOP_HISTORY else "None"

    for step in range(1, 5):
        if STOP_REQUESTED:
            final_reply = "Task rok diya gaya hai."
            break

        img_bytes, screen_w, screen_h = capture_compressed_screenshot()
        history_str = ", ".join(executed) if executed else "None yet"
        prompt_text = (
            f"Recent conversation memory:\n{recent_mem}\n\n"
            f"Current goal from {user_name}: {command}\n"
            f"Step {step}/4. Completed actions in this task: [{history_str}].\n"
            "Look at the current screenshot and return the next action JSON."
        )

        response = None
        for m in models:
            try:
                response = client.models.generate_content(
                    model=m,
                    contents=[
                        types.Part.from_bytes(data=img_bytes, mime_type="image/jpeg"),
                        prompt_text,
                    ],
                    config=types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        response_mime_type="application/json",
                        max_output_tokens=220,
                    ),
                )
                break
            except Exception as err:
                print(f"[Desktop Vision Error] {m}: {err}")
                continue

        if not response:
            final_reply = f"{user_name}, AI server abhi busy hai, kuch steps baaki reh gaye."
            break

        plan = json.loads(response.text or "{}")
        final_reply = plan.get("reply") or final_reply
        act = plan.get("action")

        if act and isinstance(act, dict):
            res = execute_single_action(act, screen_w, screen_h, allow_send_enter=allow_send_enter)
            executed.append(res)

        if plan.get("done") or not act:
            break

    return {
        "mode": "vision_loop",
        "message": final_reply,
        "actions": executed,
    }


@app.get("/")
@app.get("/health")
def health():
    return {"ok": True, "service": "igcsm-desktop-agent", "failsafe": pyautogui.FAILSAFE}


@app.post("/stop")
def stop_agent():
    global STOP_REQUESTED
    STOP_REQUESTED = True
    return {"ok": True, "stopped": True}


@app.post("/run")
def run_command(req: CommandRequest):
    global STOP_REQUESTED
    STOP_REQUESTED = False

    cmd = req.command.strip()
    if not cmd:
        raise HTTPException(status_code=400, detail="command is required")

    if is_dangerous_command(cmd):
        return {
            "ok": True,
            "requires_approval": True,
            "mode": "safety_guard",
            "message": f"{req.user_name}, yeh risky action hai—bina confirmation ke nahi karunga.",
            "actions": [],
        }

    fast = try_fast_action(cmd)
    if fast:
        remember_turn(cmd, fast.get("actions", []), fast.get("message", ""))
        return {"ok": True, "requires_approval": False, **fast}

    try:
        result = run_vision_loop(cmd, req.user_name)
        remember_turn(cmd, result.get("actions", []), result.get("message", ""))
        return {"ok": True, "requires_approval": False, **result}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
