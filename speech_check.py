"""Writes down what Swati said in a short clip from the app, using Gemini.

The clip is converted with ffmpeg through pipes and sent to Gemini. The server then keeps it for 7 days
(clips.py) so the listening can be reviewed, as the parent asked; this module itself writes nothing.

Gemini is NOT told which words she should have said: told that, it "heard" them even in silence.
The app compares the words itself, loosely (words that sound close count). A clip with no voice in it
is never sent. Three listeners work at the same time (two Gemini models, and Gemini Live, the same
service that makes Mithu's voice, which has no daily limit). When the first answer already looks like
what she was asked, it is used at once; when it does not, the others get a little longer (up to
WAIT_MORE), because one of them may have heard it right ("screen is gold" first, then "The ice cream is
cold." from another). What she was asked only decides this waiting: the listeners are never told.
"""
import difflib
import asyncio
import base64
import json
import re
import subprocess
import threading
import time
import unicodedata
import urllib.error
import urllib.request

import websockets
import websockets.exceptions  # not loaded by the line above before the first connection

import voice_maker as vm

# Thinking is switched off: it only makes it slow.
MODELS = [("gemini-flash-lite-latest", {"thinkingLevel": "minimal"}), ("gemini-2.5-flash", {"thinkingBudget": 0})]
SPARE = ("gemini-flash-latest", None)  # when both of the others fail
MAX_SECONDS = 40
WAIT_MORE = 5    # seconds from the start: how long to wait for the others when the first answer does not fit
PER_DAY = 300  # clips per player per day, so a stuck button cannot use up the Gemini quota
QUIET_DB = -42  # loudest point below this: nobody spoke
PROMPT = ("Transcribe this audio exactly: a 6-year-old child in India speaking English (an Indian accent is "
          "normal). Write only the words actually said, spelled as they sound. Do not guess or complete anything. "
          "A child's word can often be heard two ways (lamb or lamp, comb or come): when you are not sure, put the "
          'other way of hearing the whole thing in "also". '
          'Reply with JSON only: {"heard": "...", "also": ""}; use "" for heard when no words are spoken.')

# A question that may be answered in Hindi (the Hindi bridge, stage 1): English and Hindi both kept.
PROMPT_HINDI = ("Transcribe this audio exactly: a 6-year-old child in India answering in English or Hindi, or mixing "
                "both. Write English words in English letters and Hindi words in Devanagari (महल, गाने). Write only the "
                "words actually said. Do not guess, complete or translate anything. When you are not sure, put the other "
                'way of hearing the whole thing in "also". Reply with JSON only: {"heard": "...", "also": ""}; '
                'use "" for heard when no words are spoken.')
_count = {}
_lock = threading.Lock()


def _latin(text):
    """Written in Latin letters? Gemini Live sometimes writes a child's English in Korean or Hindi
    ("휴지 가져와." for "huge castle"): that is kept for the review (heard_by), never used as what she said."""
    return all(not ch.isalpha() or "LATIN" in unicodedata.name(ch, "") for ch in text)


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


def _ask(model, thinking, mp3, prompt=PROMPT):
    """One model's words for the clip: [heard, also] (empty strings left out)."""
    config = {"responseMimeType": "application/json", "temperature": 0}
    if thinking:
        config["thinkingConfig"] = thinking
    body = {"contents": [{"parts": [{"inlineData": {"mimeType": "audio/mp3", "data": base64.b64encode(mp3).decode()}},
                                    {"text": prompt}]}], "generationConfig": config}
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                                 data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", "x-goog-api-key": vm.load_key()})
    with urllib.request.urlopen(req, timeout=7) as r:
        out = json.loads(json.load(r)["candidates"][0]["content"]["parts"][0]["text"])
    heard = str(out.get("heard", "")).strip()
    also = str(out.get("also", "")).strip() if heard else ""
    return [t for t in (heard, also) if t]


async def _live_words(pcm):
    async with websockets.connect(vm.URL, additional_headers={"x-goog-api-key": vm.load_key()}, max_size=None, open_timeout=5, happy_eyeballs_delay=vm.HAPPY) as ws:
        await ws.send(json.dumps({"setup": {
            "model": f"models/{vm.MODEL}", "generationConfig": {"responseModalities": ["AUDIO"]},
            "systemInstruction": {"parts": [{"text": "Stay silent. Do not answer."}]},
            "inputAudioTranscription": {}, "realtimeInputConfig": {"automaticActivityDetection": {"disabled": True}},
        }}))
        if "setupComplete" not in json.loads(await asyncio.wait_for(ws.recv(), 5)):
            raise ValueError("setup failed")
        await ws.send(json.dumps({"realtimeInput": {"activityStart": {}}}))
        for i in range(0, len(pcm), 6400):  # 0.2 s at a time
            await ws.send(json.dumps({"realtimeInput": {"audio": {"data": base64.b64encode(pcm[i:i + 6400]).decode(), "mimeType": "audio/pcm;rate=16000"}}}))
        await ws.send(json.dumps({"realtimeInput": {"activityEnd": {}}}))
        text = ""
        try:
            while True:
                msg = json.loads(await asyncio.wait_for(ws.recv(), 3))
                content = msg.get("serverContent", {})
                text += content.get("inputTranscription", {}).get("text", "")
                if content.get("turnComplete") or content.get("generationComplete") or (text and content.get("modelTurn")):
                    break
        except asyncio.TimeoutError:
            pass
        return text.strip()


def _live(mp3):
    """Gemini Live writes down the clip (its input transcription)."""
    pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-ar", "16000", "-f", "s16le", "pipe:1"],
                         input=mp3, capture_output=True).stdout
    text = asyncio.run(asyncio.wait_for(_live_words(pcm), 8))
    if not text:
        raise ValueError("nothing written down")
    return [text]


def _fits(texts, ask):
    """Do the words heard so far already look like what she was asked? Only decides whether to wait
    for the other listeners. A loose check: the app compares properly afterwards."""
    said = " ".join(texts).lower()
    words = re.findall(r"[a-z']+", said)
    # Close spelling alone is not enough: "gold" is 75% like "cold" but starts with another sound, and
    # returning it at once (before a listener that heard "cold") turned her right answer wrong.
    start = lambda w: re.sub(r"^(?:k(?=n)|w(?=r)|g(?=n))", "", w)[:1]
    near = lambda w: w in words or any(start(w) == start(x) and difflib.SequenceMatcher(None, w, x).ratio() >= 0.75 for x in words)
    if ask.get("kind") == "read" and ask.get("text"):
        return all(near(w) for w in re.findall(r"[a-z']+", str(ask["text"]).lower()))
    if ask.get("kind") == "frame" and ask.get("text"):  # "Say it with Mithu": little words may be missing. On 2 Jan "The girl reads" came back as "doggal reads"
        return all(near(w) for w in re.findall(r"[a-z']+", str(ask["text"]).lower()) if w not in ("the", "a", "an", "is"))
    if ask.get("kind") == "echo" and ask.get("text"):  # "Say it with me": the app takes 6 of 10 words (engine.js)
        want = re.findall(r"[a-z']+", str(ask["text"]).lower())
        return sum(near(w) for w in want) >= 0.6 * len(want)
    if ask.get("kind") == "answer" and isinstance(ask.get("keys"), list):
        return any((str(k).lower() in said) if " " in str(k) else near(str(k).lower()) for k in ask["keys"])
    return True  # a story: anything she says counts


def transcribe(audio_b64, ask=None):
    """Returns (result, mp3, heard_by). result is {"texts": [ways of hearing it, best first], "silence": bool};
    mp3 is the clip as sent to Gemini (b"" when there was none); heard_by is a list that fills in, also
    after this returns, with what each listener heard and how fast ({"who", "texts" or "error", "ms",
    "in_time"}), for reviewing the listening. `ask` (what she was asked) only decides how long to wait for
    the other listeners. Raises RuntimeError when Gemini cannot be reached."""
    ask = ask or {}
    mp3 = to_mp3(base64.b64decode(audio_b64))
    if len(mp3) < 1000 or loudest(mp3) < QUIET_DB:
        return {"texts": [], "silence": True}, mp3, []
    answers, problems, heard_by = [], [], []
    cond = threading.Condition()
    t0 = time.time()
    finished = [0]
    returned = [False]

    hindi = bool(ask.get("hindi"))
    prompt = PROMPT_HINDI if hindi else PROMPT
    listeners = [(m, lambda m=m: _ask(*m, mp3, prompt)) for m in MODELS] + [(("gemini-live", None), lambda: _live(mp3))]

    def listen(name, ask_one):
        try:
            texts = ask_one()
            entry = {"who": name[0], "texts": texts}
        except (urllib.error.URLError, TimeoutError, asyncio.TimeoutError, KeyError, IndexError, ValueError, OSError,
                websockets.exceptions.WebSocketException) as e:
            texts, entry = None, {"who": name[0], "error": f"{getattr(e, 'code', type(e).__name__)}"}
        with cond:
            entry.update(ms=int((time.time() - t0) * 1000), in_time=not returned[0])
            heard_by.append(entry)
            if texts is None:
                problems.append(f"{entry['who']} {entry['error']}")
            elif not returned[0]:
                answers.append(texts)
            finished[0] += 1
            cond.notify_all()

    for item in listeners:
        threading.Thread(target=listen, args=item, daemon=True).start()
    heard = lambda: [t for found in answers for t in found if hindi or _latin(t)]
    with cond:
        cond.wait_for(lambda: heard() or finished[0] == len(listeners), timeout=8)
        # The first answer does not look right: give the others a little longer.
        while finished[0] < len(listeners) and not (heard() and _fits(heard(), ask)) and time.time() < t0 + WAIT_MORE:
            cond.wait(timeout=max(0.05, t0 + WAIT_MORE - time.time()))
    if not answers:  # all busy: one more model, then the fast one once more
        for model in (SPARE, MODELS[0]):
            listen(model, lambda m=model: _ask(*m, mp3, prompt))
            if answers:
                break
    with cond:
        returned[0] = True
        if not answers:
            raise RuntimeError("listening failed: " + ", ".join(problems))
        texts = []
        for t in heard():
            if t.lower() not in (x.lower() for x in texts):
                texts.append(t)
    return {"texts": texts, "silence": not texts}, mp3, heard_by
