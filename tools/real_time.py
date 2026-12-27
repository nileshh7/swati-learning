"""Plays one game of her path in real time, with Mithu's real recordings (docs/testing.md), like a child who listens
to each question to its end, thinks a moment and is right. The other robots run fast and without sound.

    BASE=http://127.0.0.1:8013 LOGIN=tkid1:testpass123 python tools/real_time.py d1 0 [folder for its log]

d1 0: the first game of stop d1. LOGIN: a test player who is an admin (every stop is open). A game takes as long as
a child needs, so run the games of a stop side by side, each with its own LOGIN. The test server needs the
recordings: copy app/voice into its app folder. THINK=2000: how long she thinks, in ms. PROGRESS=file.json: begin
with a copy of a real child's progress (then the warm-up has her old mistakes).

It tells how long the game took, the longest time of only listening, and every line that was not recorded (live, or
the browser's robot voice) or came late.
"""
import json
import os
import sys
import time

STOP, GAME = sys.argv[1], int(sys.argv[2])
OUT = sys.argv[3] if len(sys.argv) > 3 else None
sys.argv = ["test_play.py", OUT or ".", "411x729"]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import test_play as robot  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

BASE = os.environ.get("BASE", "http://127.0.0.1:8013")
USER, PW = os.environ.get("LOGIN", "tkid1:testpass123").split(":", 1)
THINK = int(os.environ.get("THINK", 2000))
robot.CLEAN = True
LATE = 900  # ms from the moment a line is wanted until it is heard

SETUP = """
window.__quietAt = 0; window.__on = false;
const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
  if (!this.__watched) {
    this.__watched = true;
    for (const e of ['ended', 'pause']) this.addEventListener(e, () => { window.__on = false; window.__quietAt = performance.now(); });
    this.addEventListener('playing', () => { window.__on = true; });
  }
  return play.call(this);
};
window.__listenFake = async () => { const st = window.__step; await new Promise((r) => setTimeout(r, 1500));
  return { texts: [st.kind === 'read' || st.kind === 'echo' ? st.text : st.kind === 'answer' ? st.answer : 'one day the puppy was lost in the park and a kind girl helped it'], spoke: true }; };
"""


class Slow:
    """The page, for a robot that taps like a child: every little wait is longer."""

    def __init__(self, page):
        self.page = page

    def __getattr__(self, name):
        return getattr(self.page, name)

    def wait_for_timeout(self, ms):
        self.page.wait_for_timeout(ms * 8)


def quiet(page, ms):
    """Mithu has said all he wants to say."""
    page.wait_for_function("(ms) => !window.__on && performance.now() - window.__quietAt > ms", arg=ms, timeout=60000)


def speak(page):
    for _ in range(3):
        page.wait_for_selector("#play .speak-box:not(.asleep) .mic-btn", timeout=20000)
        box = page.locator("#play .mic-btn").bounding_box()
        page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        before = page.evaluate("document.querySelector('#play').dataset.step")
        page.mouse.down()
        page.wait_for_timeout(2000)
        page.mouse.up()
        try:
            page.wait_for_function("([s]) => document.querySelector('#play .overlay') || document.querySelector('#play').dataset.step !== s", arg=[before], timeout=20000)
            return
        except Exception:
            pass


log = []
with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", args=["--autoplay-policy=no-user-gesture-required"])
    ctx = browser.new_context(viewport={"width": 411, "height": 729})
    ctx.add_init_script(SETUP)
    api = f"{BASE}/api/progress/{USER}"
    assert ctx.request.post(f"{BASE}/api/login", data={"username": USER, "password": PW}).ok
    if os.environ.get("PROGRESS"):
        keep = json.load(open(os.environ["PROGRESS"], encoding="utf-8"))
        keep.pop("saves", 0)
        empty = {"lessonStars": {}, "reports": {}, "review": {}, "words": {}, "resume": {}, "path": {}, "stories": []}
        ctx.request.put(api, data={**empty, "saves": ctx.request.get(api).json().get("saves", 0)})
        assert ctx.request.put(api, data={**keep, "saves": ctx.request.get(api).json().get("saves", 0)}).ok
    page = ctx.new_page()
    page.on("request", lambda r: r.url.endswith("/api/log") and log.append((time.time(), json.loads(r.post_data or "{}"))))
    page.on("pageerror", lambda e: log.append((time.time(), {"ev": "error", "text": str(e)})))
    page.goto(f"{BASE}/app/#/")
    page.wait_for_selector("#home.active", timeout=20000)
    page.evaluate("(h) => { location.hash = h; }", f"#/go/{STOP}/{GAME}")
    prev, pages, began = None, [], time.time()
    while True:
        page.wait_for_function("([p]) => document.querySelector('#play .overlay') || (document.querySelector('#play').dataset.step && document.querySelector('#play').dataset.step !== p)", arg=[prev or ""], timeout=60000)
        if page.locator("#play .overlay").count():
            break
        prev = page.evaluate("document.querySelector('#play').dataset.step")
        step = page.evaluate("window.__step")
        t0 = time.time()
        hers = step["type"] not in ("teach", "story", "mission")
        turn = None  # when Mithu has finished, and it is her turn
        if step["type"] == "teach" and step.get("auto"):
            pass
        elif step["type"] == "teach":
            while True:  # a long page has a Next in the middle too (without Again)
                page.wait_for_selector("#play .actions button", timeout=60000)
                last = page.locator("#play .actions button", has_text="Again").count()
                quiet(page, 1000)
                page.locator("#play .actions button", has_text="Next").click()
                if last:
                    break
                pages.append({"step": prev, "extra": False, "what": "she taps Next in the middle", "hers": True, "turn": time.time() - t0, "at": t0})
                t0 = time.time()
        elif step["type"] == "story":  # each next part of the story waits for her tap
            while True:
                page.wait_for_selector("#play .story-part.next, #play .actions button", timeout=60000)
                if page.locator("#play .actions button").count():
                    break
                pages.append({"step": prev, "extra": False, "what": "she taps the next part", "hers": True, "turn": time.time() - t0, "at": t0})
                page.wait_for_timeout(THINK)
                page.locator("#play .story-part.next").click()
                t0 = time.time()
            quiet(page, 1000)
            robot.act(Slow(page), step)
        else:
            page.wait_for_timeout(800)
            quiet(page, 1000)
            turn = time.time() - t0 - 1
            if hers:
                page.wait_for_timeout(THINK)
            speak(page) if step["type"] == "speak" else robot.act(Slow(page), step)
        pages.append({"step": prev, "extra": bool(step.get("extra")), "what": step.get("label") or (step.get("say") or "")[:40], "hers": hers, "turn": turn, "at": t0})
    end = time.time()
    quiet(page, 1500)
    browser.close()

for k, pg in enumerate(pages):
    pg["seconds"] = (pages[k + 1]["at"] if k + 1 < len(pages) else end) - pg["at"]
# The longest time of only listening: pages without anything to do, and the question that follows.
longest, now, since = (0, ""), 0, ""
for pg in pages:
    if not pg["hers"]:
        now, since = now + pg["seconds"], since or pg["step"]
    else:
        longest = max(longest, (now + (pg["turn"] or 0), since or pg["step"]))
        now, since = 0, ""
longest = max(longest, (now, since))
print(f"{STOP} game {GAME}: {(end - began) / 60:.1f} minutes, {sum(x['hers'] for x in pages)} times her turn in {len(pages)} pages, at most {longest[0]:.0f} s of only listening (from {longest[1]})")
for pg in pages:
    print(f"  {pg['step']:<13}{'warm-up ' if pg['extra'] else ''}{pg['seconds']:5.1f} s   {pg['what'][:60]}")
played = [e for _, e in log if e.get("ev") == "played"]
print(f"  {len(played)} lines heard, {sum(e.get('lengthMs') or 0 for e in played) / 1000:.0f} s of Mithu's voice")
bad = [f"no recording ({e.get('ev')}): {e.get('text')}" for _, e in log if e.get("ev") in ("robot", "live")]
bad += [f"late, {e['delayMs']} ms: {e['text']}" for e in played if (e.get("delayMs") or 0) > LATE]
bad += [f"page error: {e['text']}" for _, e in log if e.get("ev") == "error"]
print("  " + ("\n  ".join(bad) if bad else "every line came from its recording, and in time"))
sys.exit(bool(bad))
