"""Swati's speaking clips, kept for 7 days so the listening can be reviewed (the parent's choice), then
deleted by themselves.

They live in data/clips/ on the server: private (never served to the web as files, never in git).
Each clip is an mp3 with a .json beside it: when, who, what she was asked, what each listener heard
and how fast, what the app decided, and the parent's mark after listening ("heard wrong" / "heard right").
Only the admin can play a clip or mark it (parent report).
"""
import json
import os
import re
import secrets
import threading
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(ROOT, "data", "clips")
KEEP_DAYS = 7
_ID = re.compile(r"^\d{8}-\d{6}-[0-9a-f]{6}$")
_lock = threading.Lock()


def valid(cid):
    return bool(_ID.match(str(cid)))


def _file(cid, ext):
    return os.path.join(DIR, f"{cid}.{ext}")


def read(cid):
    if not valid(cid):
        return None
    try:
        with open(_file(cid, "json"), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def _write(cid, data):
    tmp = _file(cid, "json.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(tmp, _file(cid, "json"))


def save(who, mp3, info):
    """Keeps a clip and its note; returns the clip's id."""
    os.makedirs(DIR, exist_ok=True)
    cid = f"{time.strftime('%Y%m%d-%H%M%S')}-{secrets.token_hex(3)}"
    with _lock:
        with open(_file(cid, "mp3"), "wb") as f:
            f.write(mp3)
        _write(cid, {"id": cid, "at": time.time(), "who": who, **info})
    cleanup()
    return cid


def update(cid, who=None, **fields):
    """Adds to a clip's note (only the player's own clips when `who` is given)."""
    with _lock:
        data = read(cid)
        if not data or (who is not None and data.get("who") != who):
            return False
        data.update(fields)
        _write(cid, data)
        return True


def audio(cid):
    if not valid(cid):
        return None
    try:
        with open(_file(cid, "mp3"), "rb") as f:
            return f.read()
    except OSError:
        return None


def cleanup():
    """Deletes clips (and their notes) recorded more than KEEP_DAYS days ago; the id says when."""
    limit = time.time() - KEEP_DAYS * 86400
    try:
        names = os.listdir(DIR)
    except OSError:
        return
    for name in names:
        try:
            if time.mktime(time.strptime(name[:15], "%Y%m%d-%H%M%S")) < limit:
                os.remove(os.path.join(DIR, name))
        except (ValueError, OSError):
            pass
