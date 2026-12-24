"""Records the 26 letter sounds (phonics) again, so each one is clear and as loud as the sentences.

Every letter gets its own instruction (m: "the sound at the start of man, a hummed mmm"). A take is kept
only if it is short and not silent, and a listening check (a Gemini model hears the clip) agrees it is
that letter's sound, not the letter's name and no extra words. The clip is trimmed, made as loud as the
sentences, and starts with a short silence so a phone that is slow to start playing does not swallow it.
New files get new names (phones do not play an old cached copy); the old files stay where they are.

Run on the server, with the key in GEMINI_API_KEY:
    python phonics_voice.py            all letters
    python phonics_voice.py m a n      only these letters
    python phonics_voice.py --check    listen to the recordings the app uses now
    python phonics_voice.py --repad    give the recordings in use the current silence before and after (no key needed)
"""
import asyncio
import base64
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

import websockets

import voice_maker as vm

# letter: (word it starts, how to say the sound, what the voice is given to read)
LETTERS = {
    "a": ("ant", "the short a of ant, apple and cat. Not the long aa of car, not the letter name ay", "a"),
    "b": ("bat", "a short bouncy b with only a tiny uh after it", "b"),
    "c": ("cat", "a hard k sound with only a tiny uh after it", "c"),
    "d": ("dog", "a short d with only a tiny uh after it", "d"),
    "e": ("egg", "the short e of egg and bed. Not the letter name ee", "e"),
    "f": ("fish", "a soft fff made by resting the top teeth on the bottom lip and blowing, held for half a second, "
                  "with no uh after it. It must not sound like sss", "fff"),
    "g": ("goat", "a hard g with only a tiny uh after it. Not the letter name jee", "g"),
    "h": ("hat", "a breathy h, a little puff of air", "h"),
    "i": ("ink", "the short i of ink, it and pin: a quick ih. Never the letter name eye", "ih"),
    "j": ("jam", "a short j, as at the start of jam and jug, with only a tiny uh after it. It must not sound like d", "juh"),
    "k": ("kite", "a hard k with only a tiny uh after it", "k"),
    "l": ("lion", "a long lll, held for half a second, with no uh after it", "lll"),
    "m": ("man", "a hummed mmm, held for half a second, with no uh after it", "mmm"),
    "n": ("net", "a hummed nnn, held for half a second, with no uh after it", "nnn"),
    "o": ("on", "the short o of on, dog and box. Not the letter name oh", "o"),
    "p": ("pen", "a quiet p, a little puff of air with only a tiny uh after it", "p"),
    "q": ("queen", "kw, the sound at the start of queen", "kw"),
    "r": ("rat", "a growling rrr, held for half a second, with no uh after it", "rrr"),
    "s": ("sun", "a hissing sss like a snake, held for half a second", "sss"),
    "t": ("tap", "a short t, a tap of the tongue with only a tiny uh after it", "t"),
    "u": ("up", "the short u of up, bus and sun: a quick uh. Never the letter name you", "uh"),
    "v": ("van", "a buzzing vvv, held for half a second", "vvv"),
    "w": ("web", "a short w, the sound at the start of web", "w"),
    "x": ("box", "ks, the sound at the end of box", "ks"),
    "y": ("yak", "a short y, the sound at the start of yak and yellow", "y"),
    "z": ("zip", "a buzzing zzz like a bee, held for half a second", "zzz"),
}
SYSTEM = ("You are the voice of a phonics teacher for a 6-year-old child in India. Say ONLY one letter sound, once, "
          "loud and clear: {how}. It is the first sound of the word '{word}', but do NOT say the word '{word}' and do "
          "NOT say the letter's name. No other words, no greeting, nothing before or after the sound.")
LISTEN_MODELS = ["gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash"]
LISTEN = ("This short audio clip should be a phonics teacher saying ONE English letter sound to a child. "
          "Reply with JSON only: {\"letter\": the letter whose SOUND it is (for example \"m\" for mmm, \"c\" or \"k\" for "
          "the k sound, \"x\" for ks, \"q\" for kw), \"name\": true if the speaker said the letter's NAME (like em, bee, "
          "ay, eye, oh, you) instead of its sound, \"extra\": true if there are any other words or sounds, "
          "\"ipa\": the sound in IPA, for example \"m\", \"æ\", \"ɪ\", \"aɪ\"}")
# Short vowels must be the short sound (ɪ in ink), never the letter name (aɪ for i).
VOWELS = {"a": {"æ", "a", "ɛ"}, "e": {"ɛ", "e"}, "i": {"ɪ", "i"}, "o": {"ɒ", "ɔ", "ɑ", "o"}, "u": {"ʌ", "ə", "ɐ"}}
SAME = {"c": {"c", "k"}, "k": {"c", "k"}, "q": {"q", "k", "c"}, "x": {"x"}, "u": {"u", "uh", "ʌ"}}
# Silence around each sound. Short, because quick taps on m, a, n should hear sound at once,
# and the gap between sounds read one after another should be small enough to blend.
LEAD_MS = 80
TAIL_S = 0.10
TRIM = ("silenceremove=start_periods=1:start_threshold=-42dB,areverse,"
        "silenceremove=start_periods=1:start_threshold=-42dB,areverse")


def good(letter, heard):
    ipa = str(heard.get("ipa", "")).strip("/[] ").replace("ː", "")
    vowel_ok = letter not in VOWELS or ipa in VOWELS[letter]
    return (str(heard.get("letter", "")).lower() in SAME.get(letter, {letter})
            and not heard.get("name") and not heard.get("extra") and vowel_ok)


def sounds_in_app():
    """The app's letter-sound texts (a: 'aa', m: 'muh', ...); the recordings are filed under these."""
    js = open(os.path.join(vm.ROOT, "app", "engine.js"), encoding="utf-8").read()
    block = re.search(r"export const SOUNDS = \{(.*?)\};", js, re.S).group(1)
    return dict(re.findall(r"(\w): '([^']+)'", block))


async def record(letter, key):
    word, how, text = LETTERS[letter]
    async with websockets.connect(vm.URL, additional_headers={"x-goog-api-key": key}, max_size=None, open_timeout=20, happy_eyeballs_delay=vm.HAPPY) as ws:
        await ws.send(json.dumps({"setup": {
            "model": f"models/{vm.MODEL}",
            "generationConfig": {"responseModalities": ["AUDIO"],
                                 "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": vm.VOICE}}}},
            "systemInstruction": {"parts": [{"text": SYSTEM.format(how=how, word=word)}]},
            "outputAudioTranscription": {},
        }}))
        first = json.loads(await asyncio.wait_for(ws.recv(), 20))
        if "setupComplete" not in first:
            raise RuntimeError("setup failed")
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


def ffmpeg(args, data):
    p = subprocess.run(["ffmpeg", "-loglevel", "error", *args], input=data, capture_output=True)
    return p.stdout if p.returncode == 0 else b""


def pad(wav, gain=0.0):
    """mp3 of the sound with LEAD_MS of silence before it and TAIL_S after it."""
    return ffmpeg(["-i", "pipe:0", "-af", f"volume={gain:.1f}dB,adelay={LEAD_MS}:all=1,apad=pad_dur={TAIL_S}",
                   "-c:a", "libmp3lame", "-q:a", "4", "-f", "mp3", "pipe:1"], wav)


def clean(pcm):
    """Trim silence at both ends, make the loudest point -1.5 dB, add a little silence before and after."""
    wav = ffmpeg(["-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "pipe:0", "-af", TRIM, "-f", "wav", "pipe:1"], pcm)
    if len(wav) < 2000:
        return b"", 0.0
    seconds = (len(wav) - 44) / 48000
    probe = subprocess.run(["ffmpeg", "-i", "pipe:0", "-af", "volumedetect", "-f", "null", "-"], input=wav, capture_output=True)
    peak = re.search(r"max_volume: (-?[\d.]+) dB", probe.stderr.decode())
    gain = -1.5 - float(peak.group(1)) if peak else 0
    return pad(wav, gain), seconds


def listen(mp3, key):
    """Ask a Gemini model which sound it hears. Waits and tries another model when one is busy or at its limit."""
    body = {"contents": [{"parts": [{"inlineData": {"mimeType": "audio/mp3", "data": base64.b64encode(mp3).decode()}},
                                    {"text": LISTEN}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}
    problems = []
    for attempt in range(6):
        model = LISTEN_MODELS[attempt % len(LISTEN_MODELS)]
        req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                                     data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                text = json.load(r)["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(text)
        except urllib.error.HTTPError as e:
            problems.append(f"{model} {e.code}")
            time.sleep(15 if e.code in (429, 503) else 3)
    raise RuntimeError("listening check failed: " + ", ".join(problems))


def save(done):
    """File the new recordings under the app's letter-sound texts, keeping the old names for going back."""
    with vm._lock:
        index = vm._read(vm.INDEX, {})
        old_path = os.path.join(vm.VOICE_DIR, "phonics-old.json")
        old = vm._read(old_path, {})
        for text in done:
            old.setdefault(text, index.get(text))
        vm._write(old_path, old)
        index.update(done)
        vm._write(vm.INDEX, index)


def main(letters):
    key = vm.load_key()
    keys = sounds_in_app()
    done = {}
    for letter in letters:
        word = LETTERS[letter][0]
        for take in range(1, 9):
            try:
                pcm, said = asyncio.run(record(letter, key))
                mp3, seconds = clean(pcm)
                if not mp3 or not 0.12 <= seconds <= 1.3 or word in said.lower():
                    print(f"{letter} take {take}: rejected ({seconds:.2f}s, said {said.strip()!r})")
                    continue
                heard = listen(mp3, key)
                ok = good(letter, heard)
                print(f"{letter} take {take}: {seconds:.2f}s, said {said.strip()!r}, heard {heard} -> {'KEEP' if ok else 'no'}")
                if ok:
                    name = f"ph-{letter}-{int(time.time())}.mp3"
                    with open(os.path.join(vm.VOICE_DIR, name), "wb") as f:
                        f.write(mp3)
                    done[keys[letter]] = name
                    save({keys[letter]: name})  # saved at once, so a stop halfway loses nothing
                    break
            except Exception as e:  # one bad take should not stop the others
                print(f"{letter} take {take}: error {type(e).__name__} {str(e)[:120]}")
                time.sleep(2)
        else:
            print(f"{letter}: no good take, the old recording stays")
    print(f"\nnew recordings: {len(done)} of {len(letters)}")


def check(letters):
    """Listen to the recordings the app uses now and say which ones pass."""
    key = vm.load_key()
    keys = sounds_in_app()
    index = vm._read(vm.INDEX, {})
    bad = []
    for letter in letters:
        f = index.get(keys[letter])
        heard = listen(open(os.path.join(vm.VOICE_DIR, f), "rb").read(), key) if f else {}
        ok = good(letter, heard)
        bad += [] if ok else [letter]
        print(f"{letter}  {keys[letter]:<5} {f or '-':<26} heard {heard} -> {'ok' if ok else 'REDO'}")
    print("redo:", " ".join(bad) or "none")


def repad(letters):
    """Give the recordings in use the current silence before and after, under new names."""
    keys = sounds_in_app()
    index = vm._read(vm.INDEX, {})
    done = {}
    for letter in letters:
        text = keys[letter]
        f = index.get(text)
        if not f or text in done:  # c and k share one sound
            continue
        wav = ffmpeg(["-i", os.path.join(vm.VOICE_DIR, f), "-af", TRIM, "-ar", "24000", "-ac", "1", "-f", "wav", "pipe:1"], b"")
        mp3 = pad(wav) if len(wav) > 2000 else b""
        if not mp3:
            print(f"{letter}  {f}: could not read it, left as it is")
            continue
        name = f"ph-{letter}-{int(time.time())}p.mp3"
        with open(os.path.join(vm.VOICE_DIR, name), "wb") as out:
            out.write(mp3)
        done[text] = name
        print(f"{letter}  {text:<5} {f} -> {name}  ({(len(wav) - 44) / 48000:.2f}s of sound)")
    save(done)
    print(f"re-padded: {len(done)}")


if __name__ == "__main__":
    picked = [a for a in sys.argv[1:] if a in LETTERS] or list(LETTERS)
    if "--check" in sys.argv:
        check(picked)
    elif "--repad" in sys.argv:
        repad(picked)
    else:
        main(picked)
