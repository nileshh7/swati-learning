"""Players (users) and their progress, stored on the server in data/ (never served as files).

data/profiles.json            [{"id", "name", "avatar", "role", "salt", "hash", "disabled"}]
                              role: "admin" (parent), "child" or "guest"; id is the username
data/progress/<id>.json       {"finished", "lessonStars", "reports", "review", "words", "resume"}
"""
import hashlib
import json
import os
import re
import secrets
import threading

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "data")
PROFILES = os.path.join(DATA, "profiles.json")
PROGRESS = os.path.join(DATA, "progress")
ROLES = ("admin", "child", "guest")
_lock = threading.Lock()


def _read(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def _write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    os.replace(tmp, path)


def valid_id(uid):
    return bool(re.fullmatch(r"[a-z0-9-]{1,40}", uid or ""))


def _hash(secret, salt):
    return hashlib.pbkdf2_hmac("sha256", secret.encode(), bytes.fromhex(salt), 300_000).hex()


def public(user):
    """A user without the password fields."""
    out = {k: user[k] for k in ("id", "name", "avatar") if k in user}
    out["role"] = user.get("role", "child")
    out["disabled"] = bool(user.get("disabled"))
    out["hasPin"] = bool(user.get("hash"))
    return out


def users():
    with _lock:
        return [dict(u, role=u.get("role", "child")) for u in _read(PROFILES, [])]


def get(uid):
    return next((u for u in users() if u["id"] == uid), None)


def check_secret(user, secret):
    return bool(user and user.get("hash")) and secrets.compare_digest(_hash(secret, user["salt"]), user["hash"])


def secret_problem(role, secret):
    if role == "admin" and len(secret) < 8:
        return "The admin password needs at least 8 characters."
    if role == "child" and len(secret) < 4:
        return "The PIN needs at least 4 characters."
    return None


def create(uid, name, avatar, role="child", secret=None):
    uid = str(uid or "").strip().lower()
    if not re.fullmatch(r"[a-z0-9-]{2,20}", uid):
        raise ValueError("Username: 2–20 small letters, numbers or -")
    if role not in ROLES:
        raise ValueError("Unknown role")
    with _lock:
        items = _read(PROFILES, [])
        if any(u["id"] == uid for u in items):
            raise ValueError("That username is taken")
        item = {"id": uid, "name": str(name or uid).strip()[:20] or uid, "avatar": str(avatar or "🦁")[:8], "role": role}
        if secret:
            item["salt"] = secrets.token_hex(16)
            item["hash"] = _hash(secret, item["salt"])
        items.append(item)
        _write(PROFILES, items)
    return public(item)


def update(uid, name=None, avatar=None, disabled=None, secret=None):
    with _lock:
        items = _read(PROFILES, [])
        for u in items:
            if u["id"] == uid:
                if name:
                    u["name"] = str(name).strip()[:20]
                if avatar:
                    u["avatar"] = str(avatar)[:8]
                if disabled is not None:
                    u["disabled"] = bool(disabled)
                if secret:
                    u["salt"] = secrets.token_hex(16)
                    u["hash"] = _hash(secret, u["salt"])
                _write(PROFILES, items)
                return public(u)
    return None


def delete(uid):
    with _lock:
        items = _read(PROFILES, [])
        kept = [u for u in items if u["id"] != uid]
        if len(kept) == len(items):
            return False
        _write(PROFILES, kept)
        try:
            os.remove(os.path.join(PROGRESS, f"{uid}.json"))
        except OSError:
            pass
    return True


def get_progress(uid):
    with _lock:
        return _read(os.path.join(PROGRESS, f"{uid}.json"), {})


def put_progress(uid, data):
    if not isinstance(data, dict):
        raise ValueError("progress must be an object")
    keep = {k: data[k] for k in ("finished", "lessonStars", "reports", "review", "words", "resume") if k in data}
    path = os.path.join(PROGRESS, f"{uid}.json")
    with _lock:
        # saves counts the saves, so a device holding an unsent copy can tell whether another device
        # saved in the meantime (app.js init): the counter is the server's, never taken from the device.
        keep["saves"] = int(_read(path, {}).get("saves", 0) or 0) + 1
        _write(path, keep)
    return keep["saves"]
