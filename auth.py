"""One family password for the whole app (needed when it runs on the internet).

Set it once:   python auth.py set-password
When no password is set (the home PC), the app stays open as before.
A device that logs in gets a cookie and stays logged in for a year.
"""
import getpass
import hashlib
import hmac
import json
import os
import secrets
import sys
import threading
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
AUTH_FILE = os.path.join(ROOT, "data", "auth.json")
COOKIE = "learn_session"
YEAR = 365 * 24 * 3600
_lock = threading.Lock()
_fails = {}  # client ip -> [times of wrong passwords]


def _read():
    try:
        with open(AUTH_FILE, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def _write(data):
    os.makedirs(os.path.dirname(AUTH_FILE), exist_ok=True)
    tmp = AUTH_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f)
    os.replace(tmp, AUTH_FILE)
    try:
        os.chmod(AUTH_FILE, 0o600)
    except OSError:
        pass


def _hash(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 300_000).hex()


def enabled():
    return bool(_read().get("hash"))


def set_password(password):
    salt = secrets.token_hex(16)
    with _lock:
        # A new password logs every device out.
        _write({"salt": salt, "hash": _hash(password, salt), "sessions": {}})


def login(password, ip):
    """Returns a new session token, None for a wrong password, or 'wait' when too many tries."""
    now = time.time()
    with _lock:
        recent = [t for t in _fails.get(ip, []) if now - t < 600]
        _fails[ip] = recent
        if len(recent) >= 10:
            return "wait"
        data = _read()
        if not data.get("hash") or not hmac.compare_digest(_hash(password, data["salt"]), data["hash"]):
            recent.append(now)
            return None
        token = secrets.token_urlsafe(32)
        sessions = {t: exp for t, exp in data.get("sessions", {}).items() if exp > now}
        sessions[token] = now + YEAR
        data["sessions"] = sessions
        _write(data)
        return token


def valid(token):
    if not token:
        return False
    with _lock:
        exp = _read().get("sessions", {}).get(token)
    return bool(exp and exp > time.time())


def logout(token):
    with _lock:
        data = _read()
        if token in data.get("sessions", {}):
            del data["sessions"][token]
            _write(data)


LOGIN_PAGE = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Learning Adventure · Login</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:'Comic Sans MS','Trebuchet MS',sans-serif;
background:linear-gradient(#bde9ff,#e8f7ff 70%,#d8f5d0)}
form{background:#fff;border-radius:28px;padding:28px 24px;width:min(380px,90vw);text-align:center;box-shadow:0 10px 0 rgba(0,0,0,.08)}
h1{margin:6px 0 14px;font-size:30px;color:#2b2d42} .e{font-size:64px}
input{font:inherit;font-size:22px;width:100%;box-sizing:border-box;padding:10px 14px;border:4px solid #cfe9ff;border-radius:16px;text-align:center}
button{margin-top:16px;font:inherit;font-size:24px;font-weight:bold;color:#fff;background:#ff6b6b;border:0;border-radius:999px;padding:12px 34px;box-shadow:0 6px 0 #e04848}
p{color:#d94141;min-height:1.2em}
</style></head><body>
<form id="f"><div class="e">🔐</div><h1>Family password</h1>
<input id="pw" type="password" autocomplete="current-password" autofocus required>
<p id="msg"></p><button>Open ▶</button></form>
<script>
document.getElementById('f').onsubmit = async (e) => {
  e.preventDefault();
  const r = await fetch('/api/login', {method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({password: document.getElementById('pw').value})});
  if (r.ok) { location.href = '/app/'; return; }
  document.getElementById('msg').textContent = r.status === 429 ? 'Too many tries. Wait 10 minutes.' : 'Wrong password, try again.';
};
</script></body></html>"""


if __name__ == "__main__":
    if sys.argv[1:] == ["set-password"]:
        first = getpass.getpass("New family password (8+ characters): ")
        if len(first) < 8 or first != getpass.getpass("Type it again: "):
            sys.exit("Passwords do not match or are too short. Nothing changed.")
        set_password(first)
        print("Family password set. Every device must log in again.")
    elif sys.argv[1:] == ["off"]:
        _write({})
        print("Password removed: the app is open without login.")
    else:
        print(__doc__)
