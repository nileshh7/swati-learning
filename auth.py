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
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#4cc3ff"><title>Learning Adventure</title>
<style>
@font-face{font-family:'Andika';font-weight:400;src:url(/app/fonts/andika-400.woff2) format('woff2')}
@font-face{font-family:'Andika';font-weight:700 900;src:url(/app/fonts/andika-700.woff2) format('woff2')}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:20px;
font-family:'Andika','Trebuchet MS',sans-serif;color:#2b2d42;background:linear-gradient(180deg,#bde9ff 0%,#e8f7ff 70%,#d8f5d0 100%)}
.card{position:relative;background:#fff;border-radius:30px;padding:70px 26px 26px;width:min(400px,100%);text-align:center;
box-shadow:0 10px 0 rgba(43,45,66,.08),0 24px 50px rgba(43,45,66,.12);animation:up .6s cubic-bezier(.3,1.4,.5,1) both}
.hero{position:absolute;left:50%;top:-64px;width:128px;height:128px;margin-left:-64px;border-radius:50%;background:#fff;
display:grid;place-items:center;box-shadow:0 8px 0 rgba(43,45,66,.08)}
.hero img{width:96px;height:96px;object-fit:contain;animation:bob 3s ease-in-out infinite}
h1{margin:0 0 4px;font-size:30px} .sub{margin:0 0 16px;color:#6b7088;font-weight:700}
input{font:inherit;font-size:22px;font-weight:700;width:100%;padding:12px 16px;margin:6px 0;border:4px solid #dcecff;border-radius:18px;text-align:center;
outline:none;color:#2b2d42;transition:border-color .2s}
input:focus{border-color:#7c5cff}
button{font:inherit;font-size:22px;font-weight:800;border:0;border-radius:999px;padding:13px 34px;margin-top:12px;cursor:pointer;touch-action:manipulation;transition:transform .08s}
button:active{transform:translateY(4px)}
.go{color:#fff;background:#ff6b6b;box-shadow:0 6px 0 #e04848;width:100%}
.guest{color:#2b2d42;background:#fff7d6;box-shadow:0 5px 0 #e8d690;font-size:19px}
p#msg{color:#d94141;min-height:1.3em;margin:8px 0 0;font-weight:700} .or{display:flex;align-items:center;gap:10px;color:#9aa1b5;font-weight:700;margin:16px 0 2px}
.or::before,.or::after{content:'';flex:1;border-top:2px dashed #e3e8f5}
.shake{animation:shake .45s}
@keyframes up{from{transform:translateY(40px) scale(.95);opacity:0}to{transform:none;opacity:1}}
@keyframes bob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-6px) rotate(2deg)}}
@keyframes shake{20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
</style></head><body>
<div class="card" id="card"><div class="hero"><img src="/app/pictures/mithu-wave.svg" alt=""></div>
<form id="f"><h1>Who is playing?</h1><p class="sub">Type your name and PIN</p>
<input id="u" placeholder="Username" autocomplete="username" autocapitalize="none" required>
<input id="p" type="password" placeholder="PIN or password" autocomplete="current-password" required>
<button class="go">Let's play!</button><p id="msg"></p></form>
<div class="or">or</div><button id="g" class="guest">Play as Guest</button></div>
<script>
const msg = (t) => { document.getElementById('msg').textContent = t; };
async function go(body) {
  const r = await fetch('/api/login', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)});
  if (r.ok) { location.href = '/app/'; return; }
  msg(r.status === 429 ? 'Too many tries. Wait 10 minutes.' : r.status === 403 ? 'Guest play is switched off.' : 'Wrong username or PIN, try again.');
  const c = document.getElementById('card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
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
