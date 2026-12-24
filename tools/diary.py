"""One player's day from the play diary (voice_log.txt), line by line (docs/logs.md).

    PYTHONIOENCODING=utf-8 python tools/diary.py voice_log.txt swati 2026-12-24

Each line: time (device clock, IST), then what happened. Mithu's lines show where they came from
(saved / live / browser), how long they took to start (d=ms) and how long they played (L=ms):
a short L means she cut him off. Problems are marked with !!.
"""
import json
import sys

path, who, day = sys.argv[1], sys.argv[2], sys.argv[3]
for raw in open(path, encoding="utf-8"):
    try:
        e = json.loads(raw)
    except ValueError:
        continue
    if e.get("who") != who or not str(e.get("at", "")).startswith(day):
        continue
    at, ev = str(e["at"])[11:19], e.get("ev")
    rest = {k: v for k, v in e.items() if k not in ("who", "at", "device", "ev")}
    if ev == "played":
        slow = " !!slow" if (rest.get("delayMs") or 0) > 1500 else ""
        print(f"{at} said  {rest.get('src')} d={rest.get('delayMs')} L={rest.get('lengthMs')}{slow} | {str(rest.get('text', ''))[:110]}")
    else:
        bad = " !!" if rest.get("err") or rest.get("quit") or ev in ("save-failed", "save-unsent-dropped") else ""
        print(f"{at} {ev:<10}{bad} {json.dumps(rest, ensure_ascii=False)[:300]}")
