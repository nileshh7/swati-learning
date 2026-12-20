"""Logins: every player has a username and PIN (children) or password (admin); Guest needs none.

Create the parent's admin account on the server console (the password never leaves it):
    python auth.py create-admin
Reset anyone's PIN or password:
    python auth.py set-pin <username>
A device that logs in gets a cookie and stays logged in for a year.
"""
import getpass
import json
import os
import re
import secrets
import sys
import threading
import time

import accounts

AUTH_FILE = os.path.join(accounts.DATA, "auth.json")
COOKIE = "learn_session"
YEAR = 365 * 24 * 3600
_lock = threading.Lock()
_fails = {}  # "ip" or "user:<id>" -> times of wrong logins


def _read():
    try:
        with open(AUTH_FILE, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        data = {}
    # Sessions from the old single family password are dropped.
    data["sessions"] = {t: s for t, s in data.get("sessions", {}).items() if isinstance(s, dict)}
    data.setdefault("guest", True)
    return data


def _write(data):
    os.makedirs(os.path.dirname(AUTH_FILE), exist_ok=True)
    data.pop("salt", None)
    data.pop("hash", None)
    tmp = AUTH_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f)
    os.replace(tmp, AUTH_FILE)
    try:
        os.chmod(AUTH_FILE, 0o600)
    except OSError:
        pass


def guest_allowed():
    with _lock:
        return bool(_read()["guest"])


def set_guest(allowed):
    with _lock:
        data = _read()
        data["guest"] = bool(allowed)
        if not allowed:
            data["sessions"] = {t: s for t, s in data["sessions"].items() if s["user"] != "guest"}
        _write(data)


def _too_many(key, now):
    recent = [t for t in _fails.get(key, []) if now - t < 600]
    _fails[key] = recent
    return len(recent) >= 10


def _new_session(data, uid, now):
    token = secrets.token_urlsafe(32)
    data["sessions"] = {t: s for t, s in data["sessions"].items() if s["exp"] > now}
    data["sessions"][token] = {"user": uid, "exp": now + YEAR}
    _write(data)
    return token


def login(username, secret, ip):
    """Returns a session token, None for a wrong login, or 'wait' after too many tries."""
    now = time.time()
    uid = str(username or "").strip().lower()
    with _lock:
        if _too_many(ip, now) or _too_many(f"user:{uid}", now):
            return "wait"
        user = accounts.get(uid)
        if not user or user.get("disabled") or user["role"] == "guest" or not accounts.check_secret(user, secret):
            _fails.setdefault(ip, []).append(now)
            _fails.setdefault(f"user:{uid}", []).append(now)
            return None
        return _new_session(_read(), uid, now)


def login_guest():
    now = time.time()
    with _lock:
        data = _read()
        guest = accounts.get("guest")
        if not data["guest"] or not guest or guest.get("disabled"):
            return None
        return _new_session(data, "guest", now)


def session_user(token):
    """The logged-in user for a cookie, or None."""
    if not token:
        return None
    with _lock:
        s = _read()["sessions"].get(token)
    if not s or s["exp"] < time.time():
        return None
    user = accounts.get(s["user"])
    if not user or user.get("disabled") or (user["role"] == "guest" and not guest_allowed()):
        return None
    return user


def logout(token):
    with _lock:
        data = _read()
        if data["sessions"].pop(token, None):
            _write(data)


def end_sessions(uid):
    """Log a player out everywhere (after a new PIN, disabling or deleting)."""
    with _lock:
        data = _read()
        data["sessions"] = {t: s for t, s in data["sessions"].items() if s["user"] != uid}
        _write(data)


def has_admin():
    return any(u["role"] == "admin" and u.get("hash") and not u.get("disabled") for u in accounts.users())


LOGIN_PAGE = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Learning Adventure · Login</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:'Comic Sans MS','Trebuchet MS',sans-serif;
background:linear-gradient(#bde9ff,#e8f7ff 70%,#d8f5d0)}
.card{background:#fff;border-radius:28px;padding:26px 24px;width:min(380px,90vw);text-align:center;box-shadow:0 10px 0 rgba(0,0,0,.08)}
h1{margin:4px 0 14px;font-size:28px;color:#2b2d42} .e{font-size:58px}
input{font:inherit;font-size:22px;width:100%;box-sizing:border-box;padding:10px 14px;margin:6px 0;border:4px solid #cfe9ff;border-radius:16px;text-align:center}
button{font:inherit;font-size:22px;font-weight:bold;border:0;border-radius:999px;padding:12px 30px;margin-top:12px;cursor:pointer}
.go{color:#fff;background:#ff6b6b;box-shadow:0 6px 0 #e04848}
.guest{color:#2b2d42;background:#fff7d6;box-shadow:0 5px 0 #e8d690;font-size:19px}
p{color:#d94141;min-height:1.2em;margin:8px 0 0} hr{border:0;border-top:2px dashed #e3e8f5;margin:20px 0 6px}
</style></head><body>
<div class="card"><form id="f"><div class="e"><svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="#7c5cff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div><h1>Who is playing?</h1>
<input id="u" placeholder="Username" autocomplete="username" autocapitalize="none" required>
<input id="p" type="password" placeholder="PIN or password" autocomplete="current-password" required>
<button class="go">Open</button><p id="msg"></p></form>
<hr><button id="g" class="guest">Play as Guest</button></div>
<script>
const msg = (t) => { document.getElementById('msg').textContent = t; };
async function go(body) {
  const r = await fetch('/api/login', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)});
  if (r.ok) { location.href = '/app/'; return; }
  msg(r.status === 429 ? 'Too many tries. Wait 10 minutes.' : r.status === 403 ? 'Guest play is switched off.' : 'Wrong username or PIN, try again.');
}
document.getElementById('f').onsubmit = (e) => { e.preventDefault();
  go({username: document.getElementById('u').value, password: document.getElementById('p').value}); };
document.getElementById('g').onclick = () => go({guest: true});
</script></body></html>"""


def _ask(prompt, role):
    first = getpass.getpass(prompt)
    problem = accounts.secret_problem(role, first)
    if problem or first != getpass.getpass("Type it again: "):
        sys.exit(problem or "They do not match. Nothing changed.")
    return first


if __name__ == "__main__":
    cmd = sys.argv[1:]
    if cmd == ["create-admin"]:
        uid = input("Admin username (small letters, e.g. papa): ").strip().lower()
        name = input("Your name: ").strip() or uid
        secret = _ask("Admin password (8+ characters): ", "admin")
        try:
            existing = accounts.get(uid)
            if existing:
                sys.exit("That username is taken. Choose another.")
            accounts.create(uid, name, "🧑‍💼", "admin", secret)
        except ValueError as e:
            sys.exit(str(e))
        print(f"Admin '{uid}' created. Log in on the website with it.")
    elif len(cmd) == 2 and cmd[0] == "set-pin":
        user = accounts.get(cmd[1])
        if not user:
            sys.exit("No such username.")
        accounts.update(user["id"], secret=_ask(f"New {'password' if user['role'] == 'admin' else 'PIN'} for {user['id']}: ", user["role"]))
        end_sessions(user["id"])
        print("Changed. That player must log in again.")
    else:
        print(__doc__)
