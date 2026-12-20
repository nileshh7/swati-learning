"""Summary of voice_log.txt: voice delays, robot-voice lines, question times and idle gaps.

    python voice_report.py              # today, every player except "test"
    python voice_report.py all          # everything in the log
    python voice_report.py swati        # one player (profile id), today
"""
import json
import sys
from datetime import datetime

LOG = "voice_log.txt"


def load(day=None, who=None):
    rows = []
    for line in open(LOG, encoding="utf-8"):
        try:
            r = json.loads(line)
        except ValueError:
            continue
        try:
            r["t"] = datetime.strptime(r["at"], "%Y-%m-%d %H:%M:%S.%f")
        except (KeyError, ValueError):
            continue  # older lines without a full timestamp
        if who and r.get("who") != who:
            continue
        if not who and r.get("who") == "test":
            continue
        if day is None or r["t"].date() == day:
            rows.append(r)
    return rows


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
    asked = [r for r in steps if r["type"] not in ("teach", "mission")]
    if asked:
        secs = sorted(r["seconds"] for r in asked)
        print(f"{len(asked)} questions · median {secs[len(secs) // 2]} s · first try right {sum(r['tries'] == 0 for r in asked)}")
        print("Slowest:")
        for r in sorted(asked, key=lambda r: -r["seconds"])[:8]:
            print(f"  {r['seconds']:>5} s  tries {r['tries']}  {r['unit']} #{r['n']}  {r['label']}")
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
