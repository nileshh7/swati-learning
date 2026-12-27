"""Summary of voice_log.txt: voice delays, robot-voice lines, question times and idle gaps.

    python voice_report.py              # today, every player except "test"
    python voice_report.py all          # everything in the log
    python voice_report.py swati        # one player (profile id), today
"""
import json
import os
import sys
from datetime import datetime

LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "voice_log.txt")
PAGES = ("teach", "mission", "story")  # pages without a question
STEP = {"unit", "type", "label", "seconds", "tries", "n", "of"}  # what a "step" line always has


def load(day=None, who=None):
    rows = []
    if not os.path.exists(LOG):
        return rows
    for line in open(LOG, encoding="utf-8"):
        try:
            r = json.loads(line)
            r["t"] = datetime.strptime(r["at"], "%Y-%m-%d %H:%M:%S.%f")
            if r["ev"] == "step" and not STEP <= r.keys():
                continue
        except (KeyError, ValueError, TypeError):
            continue  # older lines without a full timestamp; one strange line must not stop the whole summary
        if who and r.get("who") != who:
            continue
        if not who and r.get("who") == "test":
            continue
        if day is None or r["t"].date() == day:
            rows.append(r)
    return rows


def summary(who=None, day=None):
    """One day of activity for the parent page: sessions, questions, mistakes and voice."""
    rows = load(day, who)
    steps = [r for r in rows if r["ev"] == "step"]
    asked = [r for r in steps if r["type"] not in PAGES and not r.get("nav") and not r.get("again")]
    sessions = []
    for r in steps:
        last = sessions[-1] if sessions else None
        if last and last["unit"] == r["unit"] and (r["t"] - last["_end"]).total_seconds() < 600:
            last["_end"] = r["t"]
        else:
            last = {"unit": r["unit"], "_start": r["t"], "_end": r["t"], "questions": 0, "wrong": 0, "stars": None}
            sessions.append(last)
        if r["type"] not in PAGES and not r.get("nav") and not r.get("again"):
            last["questions"] += 1
            last["wrong"] += 1 if r["tries"] else 0
    for r in rows:
        if r["ev"] == "unit-done":
            for sess in reversed(sessions):
                if sess["unit"] == r["unit"] and sess["_start"] <= r["t"]:
                    sess["stars"] = r["stars"]
                    sess["_end"] = max(sess["_end"], r["t"])
                    break
    sessions = [sess for sess in sessions if sess["questions"] or sess["stars"]]  # skip quick peeks
    for sess in sessions:
        start, end = sess.pop("_start"), sess.pop("_end")
        sess["start"] = f"{start:%H:%M}"
        sess["minutes"] = max(1, round((end - start).total_seconds() / 60))
    secs = sorted(r["seconds"] for r in asked)
    played = [r for r in rows if r["ev"] == "played"]
    return {
        "sessions": sessions,
        "questions": len(asked),
        "firstTry": sum(1 for r in asked if not r["tries"]),
        "medianSeconds": secs[len(secs) // 2] if secs else None,
        "slowest": [{"label": r["label"], "seconds": r["seconds"], "tries": r["tries"]} for r in sorted(asked, key=lambda r: -r["seconds"])[:5]],
        "mistakes": [{"time": f"{r['t']:%H:%M}", "label": r["label"], "tries": r["tries"], "seconds": r["seconds"]} for r in asked if r["tries"]],
        "voice": {"gemini": len(played), "robot": sum(r["ev"] == "robot" for r in rows),
                  "problems": sum(r["ev"] in ("no-start", "audio-error", "play-refused") for r in rows)},
        "devices": sorted({r.get("device", "?") for r in rows}),
    }


def main():
    args = sys.argv[1:]
    who = next((a for a in args if a != "all"), None)
    rows = load(None if "all" in args else datetime.now().date(), who)
    if not rows:
        print("No timed entries yet. Play a session first.")
        return
    played = [r for r in rows if r["ev"] == "played" and r.get("delayMs") is not None]
    robot = [r for r in rows if r["ev"] == "robot"]
    steps = [r for r in rows if r["ev"] == "step"]
    print(f"From {rows[0]['t']:%H:%M} to {rows[-1]['t']:%H:%M} · devices: {', '.join(sorted({r.get('device', '?') for r in rows}))}")

    print("\n== Voice ==")
    if played:
        d = sorted(r["delayMs"] for r in played)
        print(f"Gemini voice: {len(played)} lines · start delay median {d[len(d) // 2]} ms, worst {d[-1]} ms")
        slow = [r for r in played if r["delayMs"] > 1500]
        for r in slow[:15]:
            print(f"  slow start {r['delayMs']:>5} ms  {r['t']:%H:%M:%S}  {r['text']}")
    print(f"Robot voice: {len(robot)} lines")
    for r in robot[:15]:
        print(f"  {r['t']:%H:%M:%S}  {r['text']}")
    for ev in ("no-start", "audio-error", "play-refused"):
        n = sum(r["ev"] == ev for r in rows)
        if n:
            print(f"Problems '{ev}': {n}")

    print("\n== Questions ==")
    asked = [r for r in steps if r["type"] not in PAGES and not r.get("nav") and not r.get("again")]
    if asked:
        secs = sorted(r["seconds"] for r in asked)
        print(f"{len(asked)} questions · median {secs[len(secs) // 2]} s · first try right {sum(r['tries'] == 0 for r in asked)}")
        print("Slowest:")
        for r in sorted(asked, key=lambda r: -r["seconds"])[:8]:
            print(f"  {r['seconds']:>5} s  tries {r['tries']}  {r['unit']} #{r['n']}  {r['label']}")
    skips = sum(r.get("nav") == "skip" for r in steps)
    backs = sum(r.get("nav") == "back" for r in steps)
    if skips or backs:
        print(f"Skipped explanations: {skips} · went back: {backs}")
    quits = [r for r in steps if r.get("quit")]
    for r in quits:
        print(f"Left the game at {r['t']:%H:%M} in {r['unit']} question {r['n']} of {r['of']}")

    print("\n== Gaps (nothing happening for over 30 s) ==")
    for a, b in zip(rows, rows[1:]):
        gap = (b["t"] - a["t"]).total_seconds()
        if gap > 30:
            print(f"  {gap:>5.0f} s  {a['t']:%H:%M:%S} → {b['t']:%H:%M:%S}  after: {a.get('text') or a.get('label') or a['ev']}")


if __name__ == "__main__":
    main()
