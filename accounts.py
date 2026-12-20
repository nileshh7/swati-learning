"""Family profiles and their progress, stored on this PC in data/ (never served as files).

data/profiles.json            [{"id", "name", "avatar"}]
data/progress/<id>.json       {"finished", "lessonStars", "reports", "review"}
"""
import json
import os
import re
import secrets
import threading

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "data")
PROFILES = os.path.join(DATA, "profiles.json")
PROGRESS = os.path.join(DATA, "progress")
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


def valid_id(pid):
    return bool(re.fullmatch(r"[a-z0-9-]{1,40}", pid or ""))


def profiles():
    with _lock:
        return _read(PROFILES, [])


def create(name, avatar):
    name = str(name or "").strip()[:20] or "Friend"
    avatar = str(avatar or "🦁")[:8]
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:20] or "kid"
    with _lock:
        items = _read(PROFILES, [])
        pid = slug if slug not in {p["id"] for p in items} else f"{slug}-{secrets.token_hex(2)}"
        item = {"id": pid, "name": name, "avatar": avatar}
        items.append(item)
        _write(PROFILES, items)
    return item


def update(pid, name=None, avatar=None):
    with _lock:
        items = _read(PROFILES, [])
        for p in items:
            if p["id"] == pid:
                if name:
                    p["name"] = str(name).strip()[:20]
                if avatar:
                    p["avatar"] = str(avatar)[:8]
                _write(PROFILES, items)
                return p
    return None


def get_progress(pid):
    with _lock:
        return _read(os.path.join(PROGRESS, f"{pid}.json"), {})


def put_progress(pid, data):
    if not isinstance(data, dict):
        raise ValueError("progress must be an object")
    keep = {k: data[k] for k in ("finished", "lessonStars", "reports", "review") if k in data}
    with _lock:
        _write(os.path.join(PROGRESS, f"{pid}.json"), keep)
