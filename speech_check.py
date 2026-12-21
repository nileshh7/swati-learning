"""Writes down what Swati said in a short clip from the app, using Gemini. Only used on browsers that
cannot listen by themselves (Chrome and Safari can: there the app does not send any clip here).

The clip is only held in memory: it is converted with ffmpeg through pipes, checked, sent to Gemini,
and forgotten. Nothing is written to disk (the parent chose "check, then delete").

Gemini is NOT told which words she should have said: told that, it "heard" them even in silence.
The app compares the words itself. A clip with no voice in it is never sent.
"""
import base64
import json
import re
import subprocess
import threading
import time
import urllib.error
import urllib.request

import voice_maker as vm

# Fastest first; the others when it is busy. Thinking is switched off: it only makes it slow.
MODELS = [("gemini-flash-lite-latest", {"thinkingLevel": "minimal"}), ("gemini-2.5-flash", {"thinkingBudget": 0}),
          ("gemini-flash-latest", None)]
MAX_SECONDS = 40
PER_DAY = 300  # clips per player per day, so a stuck button cannot use up the Gemini quota
QUIET_DB = -42  # loudest point below this: nobody spoke
PROMPT = ("Transcribe this audio exactly: a 6-year-old child in India speaking English (an Indian accent is "
          "normal). Write only the words actually said, spelled as they sound. Do not guess or complete anything. "
          "A child's word can often be heard two ways (lamb or lamp, comb or come): when you are not sure, put the "
          'other way of hearing the whole thing in "also". '
          'Reply with JSON only: {"heard": "...", "also": ""}; use "" for heard when no words are spoken.')

_count = {}
_lock = threading.Lock()


def allowed(user_id):
    """True while this player has clips left today."""
    key = (user_id, time.strftime("%Y-%m-%d"))
    with _lock:
        _count[key] = _count.get(key, 0) + 1
        return _count[key] <= PER_DAY


def to_mp3(raw):
    """Any recording the browser makes (webm, mp4, ogg) -> small mono mp3, in memory."""
    p = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-t", str(MAX_SECONDS), "-ac", "1", "-ar", "16000",
                        "-c:a", "libmp3lame", "-q:a", "6", "-f", "mp3", "pipe:1"], input=raw, capture_output=True)
    return p.stdout if p.returncode == 0 else b""


def loudest(mp3):
    p = subprocess.run(["ffmpeg", "-i", "pipe:0", "-af", "volumedetect", "-f", "null", "-"], input=mp3, capture_output=True)
    m = re.search(r"max_volume: (-?[\d.]+) dB", p.stderr.decode(errors="replace"))
    return float(m.group(1)) if m else -99.0


def transcribe(audio_b64):
    """Returns {"heard": str, "also": str (a second way of hearing it, or ""), "silence": bool};
    raises RuntimeError when Gemini cannot be reached."""
    mp3 = to_mp3(base64.b64decode(audio_b64))
    if len(mp3) < 1000 or loudest(mp3) < QUIET_DB:
        return {"heard": "", "also": "", "silence": True}
    key = vm.load_key()
    problems = []
    for attempt in range(5):
        model, thinking = MODELS[attempt % len(MODELS)]
        config = {"responseMimeType": "application/json", "temperature": 0}
        if thinking:
            config["thinkingConfig"] = thinking
        body = {"contents": [{"parts": [{"inlineData": {"mimeType": "audio/mp3", "data": base64.b64encode(mp3).decode()}},
                                        {"text": PROMPT}]}], "generationConfig": config}
        req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                                     data=json.dumps(body).encode(),
                                     headers={"Content-Type": "application/json", "x-goog-api-key": key})
        try:
            with urllib.request.urlopen(req, timeout=12) as r:
                out = json.loads(json.load(r)["candidates"][0]["content"]["parts"][0]["text"])
            heard = str(out.get("heard", "")).strip()
            also = str(out.get("also", "")).strip() if heard else ""
            return {"heard": heard, "also": also if also.lower() != heard.lower() else "", "silence": not heard}
        except urllib.error.HTTPError as e:
            problems.append(f"{model} {e.code}")
            time.sleep(0.3)
        except (urllib.error.URLError, TimeoutError, KeyError, IndexError, ValueError) as e:
            problems.append(f"{model} {type(e).__name__}")
    raise RuntimeError("listening failed: " + ", ".join(problems))
