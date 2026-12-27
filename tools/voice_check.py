"""Listens to Mithu's recordings, because Claude cannot: Gemini writes down what each one says, and the ones
that do not say their line, or say it twice, are listed (docs/voice.md). Run it after new lines are recorded,
on every server that records its own voice.

    node tools/voice_lines.mjs lines.txt
    PYTHONUTF8=1 python tools/voice_check.py lines.txt           list the bad ones
    PYTHONUTF8=1 python tools/voice_check.py lines.txt --redo    and record them again
    PYTHONUTF8=1 python tools/voice_check.py                     without a list: every recording of this server

One recording at a time (several in one question get mixed up), about 20 a minute: Google allows no more. So it
takes the lines that often go wrong: the ones that last much longer than usual (said twice?) and the ones of up
to 3 words. --all takes every line. Lines found right are remembered in app/voice/checked.json and not listened
to again until they are recorded again. Nothing about the child is sent, only Mithu's voice.
"""
import concurrent.futures as cf
import difflib
import os
import re
import subprocess
import sys
import time
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, ROOT)
import accounts  # noqa: E402
import speech_check  # noqa: E402
import voice_maker as vm  # noqa: E402

KEPT = os.path.join(vm.VOICE_DIR, "checked.json")
SECOND = ("gemini-2.5-flash", {"thinkingBudget": 0})
PROMPT = ("Transcribe this recording of a text-to-speech voice in a children's app (Indian English; Hindi lines have English "
          "words in them). Write exactly the words that are said, also when something is said twice. Do not correct or complete "
          'anything. Hindi words in Devanagari, English words in English letters. Reply with JSON only: {"heard": "...", "also": ""}')


def recordings():
    """{line: its file}. Read once: while a new recording is being saved the list cannot be read for a moment."""
    for _ in range(20):
        found = vm._read(vm.INDEX, {})
        if found:
            return found
        time.sleep(0.5)
    return {}


FILES = recordings()


def file_of(text):
    return os.path.join(vm.VOICE_DIR, FILES[text])


def sound(text):
    with open(file_of(text), "rb") as f:
        return f.read()


def seconds(text):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                          file_of(text)], capture_output=True, text=True).stdout
    return float(out.strip() or 0)


def risky(text):
    return len(vm._words(text)) <= 3 or seconds(text) > 1.2 * vm.usual_seconds(text)


def in_latin(text):
    """Hindi letters as rough English ones, because a listener may write Hindi either way."""
    signs = {"\u093e": "a", "\u093f": "i", "\u0940": "i", "\u0941": "u", "\u0942": "u", "\u0947": "e", "\u0948": "ai", "\u094b": "o", "\u094c": "au",
             "\u0902": "n", "\u0901": "n", "\u094d": "", "\u093c": "", "\u0943": "ri", "\u0949": "o"}
    letters = dict(zip("अआइईउऊएऐओऔऑकखगघचछजझटठडढणतथदधनपफबभमयरलवशषसह",
                       ["a", "a", "i", "i", "u", "u", "e", "ai", "o", "au", "o", "k", "kh", "g", "gh", "ch", "chh", "j", "jh", "t", "th", "d", "dh", "n",
                        "t", "th", "d", "dh", "n", "p", "f", "b", "bh", "m", "y", "r", "l", "v", "sh", "sh", "s", "h"]))
    return "".join(signs.get(c, letters.get(c, c)) for c in unicodedata.normalize("NFD", text).replace("\u0921\u093c", "ड").replace("\u0922\u093c", "ढ"))


def hear(text, second=False):
    """The words of one recording, or None when nobody answered."""
    for wait in (0, 5, 15):
        time.sleep(wait)
        try:
            return (speech_check._ask(*SECOND, sound(text), PROMPT) or [""])[0] if second else speech_check._live(sound(text))[0]
        except Exception:  # no words, too many questions in a minute, network trouble: once more
            pass
    return None


ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()
DIGITS = {**{w: str(n) for n, w in enumerate(ONES)}, **{w: str(20 + 10 * n) for n, w in enumerate(TENS)}, "ones": "1", "tens": "10", "1s": "1", "10s": "10"}
# Words that sound the same: a listener cannot know which one is meant.
SAME = {"to": "2", "too": "2", "ate": "8", "b": "bee", "be": "bee", "c": "see", "sea": "see", "d": "dee", "n": "an", "anne": "an"}


HINDI = "शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस".split()
DIGITS.update({**{w: str(n) for n, w in enumerate(HINDI)}, "पांच": "5", "छः": "6", "पन्द्रह": "15"})
# A sum may come back in signs: "49 minus 1 is 48" as "49 - 1 = 48".
SIGNS = (("+", "plus"), ("[-−–]", "minus"), ("[×x*]", "times"), ("=", "is"))


def words(text):
    """The words, numbers always as digits: a listener writes 19, १९ or nineteen, "1 ten" or "1 10"."""
    text = text.translate({0x0966 + n: str(n) for n in range(10)})
    for sign, word in SIGNS:
        text = re.sub(rf"(?<=\d)\s*{re.escape(sign) if len(sign) == 1 else sign}\s*(?=\d)", f" {word} ", text)
    return [SAME.get(w) or DIGITS.get(w, w) for w in vm._words(text)]


def problem(text, heard):
    """Why a recording is wrong, or None. Spelling differences do not count."""
    want, got = words(text), words(heard)
    if vm.said_twice(want, got):
        return "said twice"
    if len(got) > len(want) * 1.35 + 2:
        return "extra words"
    if len("".join(got)) < len("".join(want)) * 0.6:
        return "words missing"
    # Hindi spellings differ, and a listener may write either language in the other's letters.
    alike = lambda a, b: difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
    a, b = "".join(want), "".join(got)
    if vm.DEVANAGARI.search(a + b):
        return None if max(alike(a, b), alike(in_latin(a), in_latin(b))) >= 0.55 else "other words"
    return None if alike(a, b) >= 0.72 else "other words"


def check(text):
    """(why it is wrong or None, what was heard); why is "?" when nobody answered."""
    heard = hear(text)
    why = "?" if heard is None else problem(text, heard)
    # Repeats and extra words are really there. For other words a second listener must find it wrong too.
    if why and why not in ("said twice", "extra words"):
        again = hear(text, second=True)
        if again is not None and not problem(text, again):
            why = None
        heard = f"{heard}  |  {again}"
    return why, heard


def lines_to_check():
    given = [a for a in sys.argv[1:] if not a.startswith("--")]
    if given:
        with open(given[0], encoding="utf-8") as f:
            return list(dict.fromkeys(vm.normalise(x) for x in f if x.strip()))
    names = [re.escape(u["name"]) for u in accounts.users() if u.get("name")]  # a recording with a name in it stays here
    return [t for t in FILES if not (names and re.search(rf"\b({'|'.join(names)})\b", t, re.I))]


if __name__ == "__main__":
    lines = lines_to_check()
    stamp = lambda t: int(os.path.getmtime(file_of(t)))
    fine = vm._read(KEPT, {})
    ready = [t for t in lines if t in FILES]
    todo = [t for t in ready if fine.get(t) != stamp(t) and t.lower() not in vm.PHONICS]  # "kuh" is no word to compare
    if "--all" not in sys.argv:
        with cf.ThreadPoolExecutor(12) as ex:
            todo = [t for t, r in zip(todo, ex.map(risky, todo)) if r]
    print(f"{len(lines)} lines, {len(lines) - len(ready)} not recorded yet, {len(todo)} to check", flush=True)
    bad, unheard = [], 0
    with cf.ThreadPoolExecutor(3) as ex:
        for n, (t, (why, heard)) in enumerate(zip(todo, ex.map(check, todo)), 1):
            if why == "?":
                unheard += 1
            elif why:
                bad.append(t)
                print(f"{why}: {t}\n     heard: {heard}", flush=True)
            else:
                fine[t] = stamp(t)
            if n % 20 == 0 or n == len(todo):
                vm._write(KEPT, fine)
                print(f"  {n} of {len(todo)}", flush=True)
    print(f"{len(bad)} wrong, {unheard} not checked")
    if bad and "--redo" in sys.argv:
        print("queued again:", vm.add_to_queue(bad, priority=True, redo=True))
