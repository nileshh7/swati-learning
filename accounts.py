"""Players (users) and their progress, stored on the server in data/ (never served as files).

data/profiles.json            [{"id", "name", "avatar", "role", "salt", "hash", "disabled"}]
                              role: "admin" (parent), "child" or "guest"; id is the username
data/progress/<id>.json       {"finished", "lessonStars", "reports", "review", "words", "resume", "path", "stories", "saves"}
data/progress/old/<id>.<day>.json   the file as it was before that day's first save
"""
import datetime
import glob
import hashlib
import json
import os
import re
import secrets
import shutil
import threading

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "data")
PROFILES = os.path.join(DATA, "profiles.json")
PROGRESS = os.path.join(DATA, "progress")
ROLES = ("admin", "child", "guest")
DAY_COPIES = 14   # playing days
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
        for path in (os.path.join(PROGRESS, f"{uid}.json"), *_day_copies(uid)):
            try:
                os.remove(path)
            except OSError:
                pass
    return True


def get_progress(uid):
    """{} for someone who has not played yet. A file that is there but cannot be read is an error, never an
    empty start: the game would show no stars, and the next save would put that in the file."""
    with _lock:
        try:
            with open(os.path.join(PROGRESS, f"{uid}.json"), encoding="utf-8") as f:
                return json.load(f)
        except FileNotFoundError:
            return {}


def saves(uid):
    """How many times this progress was saved: tells an open page that another device saved since."""
    with _lock:
        return int(_read(os.path.join(PROGRESS, f"{uid}.json"), {}).get("saves", 0) or 0)


def _day_copies(uid):
    return sorted(glob.glob(os.path.join(PROGRESS, "old", f"{uid}.*.json")))


def _keep_day_copy(uid, path):
    """A way back: the file as it was before the day's first save, for the last playing days."""
    copy = os.path.join(PROGRESS, "old", f"{uid}.{datetime.date.today()}.json")
    if os.path.exists(copy) or not os.path.exists(path):
        return
    try:
        os.makedirs(os.path.dirname(copy), exist_ok=True)
        shutil.copyfile(path, copy)
        for name in _day_copies(uid)[:-DAY_COPIES]:
            os.remove(name)
    except OSError as e:
        print("no copy of the progress was kept:", e)   # the save itself still goes on


def _join_path(old, new):
    """Her path from two devices (app/path.js): every stop finished on either one, with the earlier day, every
    prize, and every game that still comes back."""
    done = dict(old.get("done") or {})
    for stop, day in (new.get("done") or {}).items():
        done[stop] = min(day, done.get(stop, day))
    again = {(a.get("g"), a.get("at")): a for a in [*(old.get("again") or []), *(new.get("again") or [])]}
    return {**old, **new, "done": done, "again": [a for a in again.values() if a.get("at") not in done],
            "prizes": {**(old.get("prizes") or {}), **(new.get("prizes") or {})}}


def _join(old, new):
    """Two copies of one player's progress, new built on an older save than old (she played on two devices).
    Nothing she earned may get lost: the most stars of each part, every session she played (of one that is in
    both, by its start, the later state), for each word the entry with the latest day, the stops of her path and
    the stories she made. The rest is taken from new."""
    stars = {lesson: dict(units) for lesson, units in (old.get("lessonStars") or {}).items()}
    for lesson, units in (new.get("lessonStars") or {}).items():
        best = stars.setdefault(lesson, {})
        for unit, n in units.items():
            best[unit] = max(n, best.get(unit, 0))
    reports = {lesson: list(runs) for lesson, runs in (old.get("reports") or {}).items()}
    for lesson, runs in (new.get("reports") or {}).items():
        when = lambda run: run.get("date") or ""
        played = {run.get("start") or when(run): run for run in sorted([*reports.get(lesson, []), *runs], key=when)}
        reports[lesson] = sorted(played.values(), key=when)[-40:]
    last_day = lambda e: max([*(e.get("ok") or []), e.get("again") or "", e.get("told") or "", e.get("tip") or ""])
    words = dict(old.get("words") or {})
    for word, entry in (new.get("words") or {}).items():
        words[word] = max(entry, words.get(word, {}), key=last_day)
    joined = {**old, **new, "lessonStars": stars, "reports": reports, "words": words}
    if old.get("path") or new.get("path"):
        joined["path"] = _join_path(old.get("path") or {}, new.get("path") or {})
    if old.get("stories") or new.get("stories"):  # the stories she made, the newest last
        stories = {s.get("at"): s for s in [*(old.get("stories") or []), *(new.get("stories") or [])]}
        joined["stories"] = [stories[at] for at in sorted(stories, key=str)][-12:]
    return joined


def put_progress(uid, data):
    """Saves a player's progress. Returns the number of this save, and the joined progress when the sender's
    copy was not built on the newest save (its "saves" is not the server's count), else None."""
    if not isinstance(data, dict):
        raise ValueError("progress must be an object")
    keep = {k: data[k] for k in ("finished", "lessonStars", "reports", "review", "words", "resume", "path", "stories") if k in data}
    path = os.path.join(PROGRESS, f"{uid}.json")
    with _lock:
        old = _read(path, {})
        n = int(old.pop("saves", 0) or 0)
        behind = bool(old) and data.get("saves") != n
        if behind:
            keep = _join(old, keep)
        _keep_day_copy(uid, path)
        _write(path, {**keep, "saves": n + 1})
    return n + 1, keep if behind else None
