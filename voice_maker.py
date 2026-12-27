"""Makes the app's voice with the Gemini Live API (unlimited on the free tier).

Sentences wait in app/voice/queue.json. A few workers read them aloud through Gemini Live, check
the spoken transcript against the text, save each as an mp3 in app/voice/ and list it in
app/voice/index.json. The app can also ask for one sentence and wait for it (speak_now), and it
sends the sentences of a session ahead of time (priority), so they are ready when she gets there.
The API key never leaves this PC.
"""
import asyncio
import base64
import difflib
import hashlib
import json
import os
import re
import subprocess
import threading
import time

import websockets

ROOT = os.path.dirname(os.path.abspath(__file__))
VOICE_DIR = os.path.join(ROOT, "app", "voice")
INDEX = os.path.join(VOICE_DIR, "index.json")
QUEUE = os.path.join(VOICE_DIR, "queue.json")
KEY_FILE = os.path.join(ROOT, "gemini_api.json")

MODEL = "gemini-4-live"
VOICE = "Sulafat"
WORKERS = 3
URL = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent"
# Try IPv6 and IPv4 side by side and use whichever answers first: on 2026-12-24 the home Wi-Fi's IPv6
# route to Google hung, and with IPv6 tried alone first every recording timed out.
HAPPY = 0.25
SYSTEM = ("You are the voice of a children's learning app, not a chatbot. Read the user's text aloud EXACTLY as written, "
          "word for word, and say nothing else: no greeting, no reply, no extra words. Warm, happy, encouraging teacher "
          "voice with an Indian English accent, lively normal pace.")
HINDI_SYSTEM = ("You are the voice of a children's learning app, not a chatbot. The user's text is simple spoken Hindi "
                "(with a few English words) for a 6-year-old girl in India. Read it aloud EXACTLY as written, word for word, "
                "in natural, clear Hindi, and say the English words in Indian English. Say nothing else: no greeting, no reply, "
                "no translation. Warm, happy, gentle teacher voice, calm clear pace.")
# One English word alone. With SYSTEM "pig!" sounded like "big" and "deer!" like "Dior": 12 of 20 takes were
# understood, with this 18 of 20 (25 Dec 2026). She spells and reads these words, so their sounds must be clear.
WORD_SYSTEM = ("You are the voice of a children's reading app. The user's text is one word that a child in India is learning "
               "to read and spell. Say it once, EXACTLY as written, and say nothing else. Speak like a warm, happy teacher saying "
               "a new word: clear and careful, so that the first and the last sound are easy to hear, with a small puff of air on "
               "p, t and k. Natural length, not stretched, not spelled out.")
CHEERS = {"super", "awesome", "fantastic", "yes", "correct", "good", "hi", "listen"}  # one word, but not one to learn
DEVANAGARI = re.compile("[\u0900-\u097F]")
SOUND_SYSTEM = ("You are the voice of a children's phonics app. The user's text is one short letter sound. Say only that "
                "sound, short and clear, the way a teacher shows a letter sound to a child. Say nothing else.")
PHONICS = {"aa", "buh", "kuh", "duh", "eh", "fuh", "guh", "huh", "ih", "juh", "luh", "muh", "nuh", "aw", "puh",
           "kwuh", "ruh", "suh", "tuh", "uh", "vuh", "wuh", "ks", "yuh", "zuh"}
TRIM = ("silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:"
        "stop_threshold=-45dB:stop_duration=0.4:stop_silence=0.25")

_lock = threading.Lock()
_ready = {}       # text -> threading.Event, for requests waiting on a sentence
_busy = set()     # sentences being recorded right now


def normalise(text):
    return re.sub(r"\s+", " ", str(text)).strip()


def file_for(text, mp3):
    """Every recording has a name of its own, also when a line is recorded again: a phone keeps the files it has
    for good (serve.py) and still gets the new one at once."""
    return f'{hashlib.sha1(text.encode("utf-8")).hexdigest()[:16]}-{hashlib.sha1(mp3).hexdigest()[:6]}.mp3'


def _read(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def _write(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=0)
    for _ in range(20):  # Windows refuses to replace a file while it is being read
        try:
            os.replace(tmp, path)
            return
        except PermissionError:
            time.sleep(0.05)
    os.replace(tmp, path)


def load_key():
    """GEMINI_API_KEY from the environment (the VPS secret file), else gemini_api.json on the PC:
    a plain key, JSON with api_key/key, or a pasted curl command with x-goog-api-key."""
    if os.environ.get("GEMINI_API_KEY"):
        return os.environ["GEMINI_API_KEY"].strip()
    try:
        raw = open(KEY_FILE, encoding="utf-8-sig").read().strip()
    except OSError:
        return None
    m = re.search(r"x-goog-api-key:\s*([^'\"\s]+)", raw)
    if m:
        return m.group(1)
    try:
        data = json.loads(raw)
        return data.get("api_key") or data.get("key")
    except ValueError:
        return raw if " " not in raw else None


def add_to_queue(texts, priority=False, redo=False):
    """Queue sentences without a recording (or all of them with redo). Priority ones go first."""
    os.makedirs(VOICE_DIR, exist_ok=True)
    with _lock:
        index = _read(INDEX, {})
        queue = _read(QUEUE, [])
        fresh = []
        for t in (normalise(x) for x in texts):
            if t and len(t) <= 300 and (redo or t not in index) and t not in fresh:
                fresh.append(t)
        if priority:
            queue = fresh + [t for t in queue if t not in fresh]
        else:
            queue = queue + [t for t in fresh if t not in queue]
        _write(QUEUE, queue)
    return len(fresh)


def counts():
    with _lock:
        return len(_read(INDEX, {})), len(_read(QUEUE, []))


def recorded(text):
    with _lock:
        return _read(INDEX, {}).get(normalise(text))


def speak_now(text, timeout=12):
    """One sentence the app needs right now: record it at once (not via the queue) and return the file."""
    text = normalise(text)
    if not text or len(text) > 300:
        return None
    done = recorded(text)
    if done:
        return done
    with _lock:
        event = _ready.setdefault(text, threading.Event())
        mine = text not in _busy
        if mine:
            _busy.add(text)
    if not mine:  # a worker is already recording it
        event.wait(timeout)
        return recorded(text)
    key = load_key()
    mp3 = b""
    try:
        pcm, said = asyncio.run(asyncio.wait_for(_live(text, key), timeout))
        if pcm and (text.lower() in PHONICS or matches(text, said, len(pcm) / 48000)):
            mp3 = _to_mp3(pcm)[0]
    except Exception as e:
        print(f"[voice] live error: {type(e).__name__} {str(e)[:80]}", flush=True)
    _finish(text, mp3)
    return recorded(text)


def _words(t):
    # Hindi words count too (Devanagari letters and their vowel signs); the danda "।" does not.
    return re.findall(r"[a-z0-9'\u0900-\u0963\u0966-\u097F]+", t.lower().replace("’", "'"))


def said_twice(want, got):
    """The words of the text come a second time ("Tap the gift. Tap the gift."): Gemini does that now and
    then, and it is just the repeating that makes a child impatient."""
    n = len(want)
    return n > 0 and sum(got[k:k + n] == want for k in range(len(got) - n + 1)) > 1


def usual_seconds(text):
    """How long the voice usually takes, without the quiet at both ends (measured on 1,800 recordings)."""
    return 0.6 + 0.078 * len(text) if DEVANAGARI.search(text) else 1.0 + 0.066 * len(text)


def matches(text, said, seconds):
    """Check a recording: about as long as the text needs, and (when Live sends one) the
    transcript has the text's words, once, and not much more. Live sometimes sends no transcript."""
    if seconds < 0.3 or seconds > 0.12 * len(text) + 3:
        return False
    want, got = _words(text), _words(said)
    if said_twice(want, got):
        return False
    if not got:
        return True
    if len(want) <= 2:  # "must reply" was once accepted for "bin!". Numbers may be written either way (10, ten).
        a, b = "".join(want), "".join(got)
        other = not DEVANAGARI.search(a + b) and not re.search(r"\d", a + b) and difflib.SequenceMatcher(None, a, b).ratio() < 0.4
        return len(got) <= len(want) + 2 and not other
    hit = sum(1 for w in want if w in got)
    if DEVANAGARI.search(text):  # Hindi: spellings vary (बड़े / बडे) and English words may come back in Hindi letters
        return hit / len(want) >= 0.5 and len(got) <= len(want) + 6
    return hit / len(want) >= 0.85 and len(got) <= len(want) + 3


def _system(text):
    """How this line has to be said."""
    if text.lower() in PHONICS:
        return SOUND_SYSTEM
    if DEVANAGARI.search(text):
        return HINDI_SYSTEM
    words = _words(text)
    return WORD_SYSTEM if len(words) == 1 and words[0] not in CHEERS else SYSTEM


async def _live(text, key):
    async with websockets.connect(URL, additional_headers={"x-goog-api-key": key}, max_size=None, open_timeout=20, happy_eyeballs_delay=HAPPY) as ws:
        await ws.send(json.dumps({"setup": {
            "model": f"models/{MODEL}",
            "generationConfig": {"responseModalities": ["AUDIO"],
                                 "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": VOICE}}}},
            "systemInstruction": {"parts": [{"text": _system(text)}]},
            "outputAudioTranscription": {},
        }}))
        first = json.loads(await asyncio.wait_for(ws.recv(), 20))
        if "setupComplete" not in first:
            raise RuntimeError(f"setup failed: {str(first)[:120]}")
        await ws.send(json.dumps({"clientContent": {"turns": [{"role": "user", "parts": [{"text": text}]}], "turnComplete": True}}))
        pcm, said = b"", ""
        while True:
            msg = json.loads(await asyncio.wait_for(ws.recv(), 30))
            content = msg.get("serverContent", {})
            for part in content.get("modelTurn", {}).get("parts", []):
                if "inlineData" in part:
                    pcm += base64.b64decode(part["inlineData"]["data"])
            said += content.get("outputTranscription", {}).get("text", "")
            if content.get("turnComplete"):
                return pcm, said


def _to_mp3(pcm):
    """The recording as mp3 without the quiet at its ends, and its length in seconds."""
    raw = ["-f", "s16le", "-ar", "24000", "-ac", "1"]
    cut = subprocess.run(["ffmpeg", "-loglevel", "error", *raw, "-i", "pipe:0", "-af", TRIM, *raw, "pipe:1"], input=pcm, capture_output=True).stdout
    p = subprocess.run(["ffmpeg", "-loglevel", "error", *raw, "-i", "pipe:0", "-c:a", "libmp3lame", "-q:a", "5", "-f", "mp3", "pipe:1"],
                       input=cut, capture_output=True)
    return (p.stdout if p.returncode == 0 and cut else b""), len(cut) / 48000


def _take():
    with _lock:
        for t in _read(QUEUE, []):
            if t not in _busy:
                _busy.add(t)
                return t
    return None


def _finish(text, mp3):
    with _lock:
        if mp3:
            name = file_for(text, mp3)
            with open(os.path.join(VOICE_DIR, name), "wb") as f:
                f.write(mp3)
            index = _read(INDEX, {})
            index[text] = name   # an older file of this line stays: a page that is open may still ask for it
            _write(INDEX, index)
        _write(QUEUE, [t for t in _read(QUEUE, []) if t != text])
        _busy.discard(text)
        event = _ready.pop(text, None)
    if event:
        event.set()


async def _worker(key, fails):
    while True:
        try:
            await _work_once(key, fails)
        except Exception as e:  # never let one bad sentence stop the worker
            print(f"[voice] worker error: {type(e).__name__} {str(e)[:80]}", flush=True)
            await asyncio.sleep(2)


async def _work_once(key, fails):
    if True:
        text = _take()
        if not text:
            await asyncio.sleep(0.3)
            return
        mp3 = b""
        spare = None
        for _ in range(3):
            try:
                pcm, said = await _live(text, key)
            except Exception as e:  # network trouble or a refused session: wait and try again
                print(f"[voice] live error: {type(e).__name__} {str(e)[:80]}", flush=True)
                await asyncio.sleep(5)
                continue
            if pcm and (text.lower() in PHONICS or matches(text, said, len(pcm) / 48000)):
                made, seconds = _to_mp3(pcm)
                if made and (text.lower() in PHONICS or seconds <= 1.45 * usual_seconds(text)):
                    mp3 = made
                    break
                # Much longer than usual: perhaps said twice, though the transcript has it once. Try again,
                # and keep the shortest one.
                if made and (not spare or seconds < spare[0]):
                    spare = (seconds, made)
        mp3 = mp3 or (spare[1] if spare else b"")
        if not mp3:
            fails[text] = fails.get(text, 0) + 1
            if fails[text] < 3:
                with _lock:  # try again later, at the back of the queue
                    _busy.discard(text)
                    _write(QUEUE, [t for t in _read(QUEUE, []) if t != text] + [text])
                return
            print(f"[voice] gave up on: {text[:60]}", flush=True)
        _finish(text, mp3)


async def _report():
    last = None
    while True:
        now = counts()
        if last is not None and now != last:
            if now[1] == 0:
                print(f"[voice] all done: {now[0]} sentences ready", flush=True)
            elif now[0] // 25 != last[0] // 25:
                print(f"[voice] {now[0]} sentences ready, {now[1]} waiting", flush=True)
        last = now
        await asyncio.sleep(2)


def _run():
    key = load_key()
    if not key:
        print("[voice] no key in gemini_api.json, using the browser voice", flush=True)
        return
    fails = {}

    async def main():
        await asyncio.gather(_report(), *[_worker(key, fails) for _ in range(WORKERS)])
    asyncio.run(main())


def start():
    os.makedirs(VOICE_DIR, exist_ok=True)
    if not os.path.exists(INDEX):
        _write(INDEX, {})
    threading.Thread(target=_run, daemon=True).start()


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 2 and sys.argv[1] == "--seed":
        with open(sys.argv[2], encoding="utf-8") as f:
            print("queued", add_to_queue(line for line in f.read().splitlines()))
    elif len(sys.argv) > 1 and sys.argv[1] == "--redo-all":
        print("queued again", add_to_queue(list(_read(INDEX, {})), priority=True, redo=True))
    ready, waiting = counts()
    print(f"voice: {ready} ready, {waiting} waiting")
