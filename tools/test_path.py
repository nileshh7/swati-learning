"""Plays her path (docs/path.md) like a child, on a throwaway test server only: it changes the test player's progress.

    BASE=http://127.0.0.1:8013 LOGIN=tkid4:testpass123 python tools/test_path.py <folder for screenshots> <part>

The parts do not depend on each other: run them at the same time, each with its own LOGIN. All but `parent` need a
CHILD account (for an admin every stop is open), `parent` needs an admin one. PROGRESS=<file.json>: the progress to
begin with (a copy of a real one).

first     the first day: the warm-up with her old mistakes, her own story, a game closed half-way goes on at the same
          page, the stop is finished, My book has the story she made, one more stop as often as she asks
hard      a quick check with every answer wrong brings its games back; a game closed twice comes back later; a game
          played on the map counts; the days go on
treasure  the mix (closed half-way), two sentences for the notebook, the three boxes, the sticker in My book, the end
devices   two phones: nothing she finished on either one is lost
parent    the parent can open every stop; the report shows the path, the stories and what comes back
"""
import json
import os
import sys
import time

OUTDIR, PART = sys.argv[1], sys.argv[2]
SIZE = os.environ.get("SIZE", "390x844")
sys.argv = ["test_play.py", OUTDIR, SIZE]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import test_play as robot  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

BASE = os.environ.get("BASE", "http://127.0.0.1:8013")
USER, PW = os.environ.get("LOGIN", "tkid4:testpass123").split(":", 1)
robot.CLEAN = True
problems = []
os.makedirs(OUTDIR, exist_ok=True)

# Another day: every clock of the page runs so many days ahead.
SETUP = """window.__fast = true; window.__spoken = [];
const Real = Date; const ahead = () => (+(localStorage.getItem('__days') || 0)) * 864e5;
window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + ahead()); } static now() { return Real.now() + ahead(); } };
window.__listenFake = async () => { const st = window.__step; return { texts: [st.kind === 'read' || st.kind === 'frame' ? st.text : st.kind === 'answer' ? st.answer : 'one day the puppy was lost in the park and a girl helped it'], spoke: true }; };"""


def check(cond, what):
    print(("  ok   " if cond else "  FAIL ") + what)
    if not cond:
        problems.append(what)


class Phone:
    def __init__(self, browser, keep=None, login=None):
        w, h = map(int, SIZE.split("x"))
        self.ctx = browser.new_context(viewport={"width": w, "height": h})
        self.ctx.add_init_script(SETUP)
        user, pw = (login or f"{USER}:{PW}").split(":", 1)
        self.user = user
        assert self.ctx.request.post(f"{BASE}/api/login", data={"username": user, "password": pw}).ok
        if keep is not None:
            self.put(keep)
        self.new_page()
        self.shots = 0

    def new_page(self):
        self.page = self.ctx.new_page()
        self.page.on("pageerror", lambda e: check(False, f"page error: {e}"))
        self.page.on("console", lambda m: m.type == "error" and "NO_BUFFER_SPACE" not in m.text and check(False, f"console: {m.text}"))

    def server(self):
        return self.ctx.request.get(f"{BASE}/api/progress/{self.user}").json()

    def put(self, keep):
        """The whole progress on the server is this one now (the test player's own)."""
        now = self.server()
        # what is joined would keep the old stars: an empty file first
        self.ctx.request.put(f"{BASE}/api/progress/{self.user}", data={"lessonStars": {}, "reports": {}, "review": {}, "words": {}, "resume": {}, "path": {}, "stories": [], "finished": [], "saves": now.get("saves", 0)})
        now = self.server()
        assert self.ctx.request.put(f"{BASE}/api/progress/{self.user}", data={**keep, "saves": now.get("saves", 0)}).ok

    def shot(self, name):
        self.shots += 1
        self.page.screenshot(path=f"{OUTDIR}/{PART}_{self.shots:02d}_{name}.png")

    def home(self, days=None):
        """Opens the app (again), so many days after today."""
        if days is not None:
            self.page.goto(f"{BASE}/app/icon.svg")
            self.page.evaluate("(n) => localStorage.setItem('__days', n)", days)
        self.page.goto(f"{BASE}/app/#/")
        self.page.reload()
        self.page.wait_for_selector("#home.active", timeout=20000)
        self.page.wait_for_timeout(300)

    def card(self):
        return self.page.locator("#today").inner_text().replace("\n", " ")

    def games(self):
        """The games of today's card: how many, and how many are done."""
        return self.page.locator(".t-game").count(), self.page.locator(".t-game.done").count()

    def said(self):
        return self.page.evaluate("() => window.__spoken.splice(0)")

    def step(self):
        return self.page.evaluate("document.querySelector('#play').dataset.step")

    def next_page(self, before):
        self.page.wait_for_function("([p]) => document.querySelector('#play .overlay') || (document.querySelector('#play').dataset.step && document.querySelector('#play').dataset.step !== p)", arg=[before or ""], timeout=30000)
        return not self.page.locator("#play .overlay").count()

    def play(self, pages=None, wrong=(), choices=None):
        """Plays the open game to its end, or only so many pages. wrong: a wrong answer first on these page types.
        Returns the steps it saw."""
        seen, prev = [], None
        while self.next_page(prev):
            prev = self.step()
            step = self.page.evaluate("window.__step")
            seen.append(step)
            if pages is not None and len(seen) > pages:
                return seen
            if step["type"] == "teach" and not step.get("auto"):
                self.page.wait_for_selector("#play .actions button", timeout=30000)
            else:
                self.page.wait_for_timeout(60)
            if choices and step["type"] == "pick":
                robot.CHOICE["next"] = list(step["lines"]).index(choices[step["key"]])
            if step["type"] in wrong and step.get("rid"):
                self.wrong(step)
            robot.act(self.page, step)
        self.page.wait_for_selector("#play .done-actions button", timeout=15000)
        self.page.wait_for_timeout(250)
        return seen

    def wrong(self, step):
        right = [str(a) for a in (step["answer"] if isinstance(step.get("answer"), list) else [step.get("answer")])]
        if step["type"] == "choose":
            for b in self.page.locator("#play .actions .btn-choice").all():
                if b.inner_text().strip() not in right:
                    b.click()
                    break
        elif step["type"] == "tap":
            bad = next(it["id"] for it in step["scene"] if not it.get("p") and it["id"] not in right and it.get("for") not in right)
            self.page.locator(f'#play .item[data-id="{bad}"]').first.click(force=True)
        elif step["type"] == "order":
            self.page.locator(f'#play .item[data-id="{step["order"][-1]}"]').first.click(force=True)
        self.page.wait_for_timeout(700)

    def buttons(self):
        return [b.strip() for b in self.page.locator("#play .done-actions button").all_inner_texts()]

    def press(self, text):
        self.page.locator("#play .done-actions button", has_text=text).click()

    def begin(self):
        self.page.locator("#today .t-play").click(force=True)
        self.page.wait_for_selector("#play.active", timeout=15000)

    def close(self):
        self.page.locator("#play [data-exit]").click()
        self.page.wait_for_selector("#home.active", timeout=15000)
        self.page.wait_for_timeout(900)  # it is saved on the server too


GAMES = {}  # stop: its games, read from the page


def with_stars(keep, stop, but=()):
    """Her progress with every game of this stop played, but these."""
    for g in GAMES[stop]:
        if g in but:
            continue
        key, unit = g.rsplit(":", 1)
        keep.setdefault("lessonStars", {}).setdefault(key, {})[unit] = 3
    return keep


def day(n):
    return time.strftime("%Y-%m-%d", time.localtime(time.time() + n * 86400))


def first(b, keep):
    ph = Phone(b, keep)
    ph.home()
    ph.shot("home")
    check("Stop 1" in ph.card() and "Play" in ph.card(), f"today's card: {ph.card()}")
    n = ph.games()[0]
    ph.begin()
    want = {"where": "rain", "felt": "sad", "friend": "girl", "gave": "bread", "found": "mother", "joy": "cake"}
    seen = ph.play(choices=want)
    warm = [s for s in seen if s.get("extra")]
    print("  warm-up:", [s.get("label") for s in warm if s.get("rid")])
    check(len(warm) == 4 and warm[0]["type"] == "teach", "the warm-up: Mithu, then three questions")
    old = {r["rid"] for v in keep.get("review", {}).values() for r in v}
    if old:
        check(any(s.get("rid") in old for s in warm), "her old mistakes are in it")
    ph.shot("story_done")
    check(any("Next" in x for x in ph.buttons()) and any("Path" in x for x in ph.buttons()), f"buttons after the first game: {ph.buttons()}")
    ph.press("Next")
    ph.page.wait_for_function("location.hash === '#/go/d1/1'", timeout=8000)
    seen = ph.play(pages=4)
    check(not any(s.get("extra") for s in seen), "no second warm-up in the same stop")
    at = ph.step()
    ph.close()
    ph.shot("closed")
    check("Go on" in ph.card() and ph.games() == (n, 1), f"closed half-way: {ph.card()} {ph.games()}")
    ph.new_page()  # the app was closed
    ph.home()
    ph.begin()
    ph.next_page(None)
    check(ph.step() == at, f"it goes on at the same page: {at} and now {ph.step()}")
    ph.play()
    ph.press("Next")
    ph.play()
    check([x for x in ph.buttons() if "Finish" in x], f"the last game: {ph.buttons()}")
    ph.shot("last_game")
    ph.press("Finish")
    ph.page.wait_for_selector("#home.active")
    ph.page.wait_for_timeout(600)
    check("Well done!" in ph.card() and "One more stop" in ph.card(), f"the stop is done: {ph.card()}")
    check("Well done! You finished your stop!" in ph.said(), "Mithu says it is done")
    ph.shot("done")
    ph.page.locator("#bookBtn").click()
    ph.page.wait_for_selector("#book.active")
    ph.page.wait_for_timeout(300)
    lines = ph.page.locator(".b-story .b-line").all_inner_texts()
    print("  her story:", " ".join(lines))
    check(lines == ["One day, a puppy was lost in the rain.", "The puppy was sad.", "A helpful girl saw the puppy.", "She gave it some bread.", "The puppy found its mother.", "The happy puppy ate some cake."], "My book has the story she made")
    ph.shot("book")
    ph.said()
    ph.page.locator(".b-read").click()
    ph.page.wait_for_function("() => window.__spoken.length >= 6 && !document.querySelector('.b-line.now')", timeout=15000)
    check(ph.said() == lines, "Mithu reads it, line by line")
    ph.page.go_back()
    ph.page.wait_for_selector("#home.active")
    ph.page.locator("#today [data-act=more]").click()
    ph.page.wait_for_timeout(300)
    check("Stop 2" in ph.card() and "Play" in ph.card(), f"one more stop: {ph.card()}")
    ph.home()
    check("Stop 2" in ph.card(), "still there when she opens the app again")
    d = ph.server()
    check(d["path"]["done"] == {"d1": day(0)} and d["path"].get("more") == day(0), f"on the server: {d['path']}")
    # the second stop is played too: she may ask for a third one
    ph.put(with_stars(d, "d2"))
    ph.home()
    check("Well done!" in ph.card() and "One more stop" in ph.card(), f"after two stops: {ph.card()}")
    ph.shot("two_stops")
    ph.said()
    ph.page.locator(".stop[data-stop=d2c]").click(force=True)
    ph.page.wait_for_timeout(300)
    check(ph.said() == ["पहले वो स्टॉप पूरा करो जो अभी खुला है!"], "a tap on a stop that is not open yet")
    check(ph.page.locator(".stop[data-stop=d2c] .ic-lock").count() == 1 and not ph.page.locator(".stop[data-stop=d2b] .ic-lock").count(), "it has a lock, the next one has none")
    ph.page.locator(".stop[data-stop=d2b]").click(force=True)
    ph.page.wait_for_timeout(300)
    check("Stop 3" in ph.card() and "Play" in ph.card(), f"a tap on the next stop opens it: {ph.card()}")
    ph.page.locator(".stop[data-stop=d1]").click(force=True)
    ph.page.wait_for_selector("#chapter.active")
    check(ph.page.locator("#units .node").count() == n, "a finished stop shows its games, to play again")
    ph.page.locator("#units .node").last.click()
    ph.play()
    check([x for x in ph.buttons() if "OK" in x], f"played again: {ph.buttons()}")
    ph.press("OK")
    ph.page.wait_for_selector("#chapter.active")
    ph.home(1)
    check("Stop 3" in ph.card() and "Play" in ph.card(), f"the next day: {ph.card()}")


def hard(b, keep):
    ph = Phone(b, with_stars(keep, "d1", but=["Math|tricks:mt-check"]))
    ph.home()
    check(ph.games() == (3, 2), f"two of three games are played already: {ph.games()}")
    ph.begin()
    ph.play(wrong=("choose", "tap", "order"))
    ph.press("Finish")
    ph.page.wait_for_selector("#home.active")
    ph.page.wait_for_timeout(500)
    again = ph.server()["path"]["again"]
    print("  comes back:", [(a["g"].split(":")[1], a["at"]) for a in again])
    check([a["at"] for a in again][:3] == ["d2b", "d2c", "d3"] and all(a["at"] is None for a in again if a["at"] not in ("d2b", "d2c", "d3", "d4", "d4b", "d5", "d6", "d7")), "each gap of the quick check gets its own stop")
    check(any(a["g"] == "Math|tricks:mt-check" for a in again), "the check itself was too hard: it comes back too")
    shut = "EVS|games:evs-air"
    ph.put(with_stars(ph.server(), "d2", but=[shut]))
    ph.home(1)
    check("Stop 2" in ph.card() and ph.games() == (4, 3), f"the next day: {ph.card()} {ph.games()}")
    for n in (1, 2):
        ph.begin()
        ph.play(pages=(4, 2)[n - 1], wrong=("choose", "tap"))  # two wrong answers each time: a real try
        ph.close()
        if n == 1:
            check("Go on" in ph.card(), "closed once: it waits for her")
        else:
            check("Well done!" in ph.card(), f"closed twice after real tries: the path goes on ({ph.card()})")
    p = ph.server()["path"]
    back = [a for a in p["again"] if a["g"] == shut]
    check(back and back[0]["from"] == "d2" and p["over"].get(shut) == "d2", f"it comes back later: {back}")
    # The third day: the game that comes back is the first one; a game of the stop is played on the map.
    ph.put(with_stars(ph.server(), "d2b"))
    ph.home(2)
    ph.shot("comes_back")
    check("Stop 3" in ph.card() and ph.games() == (4, 3) and "now" in (ph.page.locator(".t-game").first.get_attribute("class") or ""), f"what comes back is left, and first: {ph.games()}")
    ph.begin()
    title = ph.page.evaluate("location.hash")
    ph.play()
    check(title == "#/go/d2b/0", f"it is game 0 of the stop: {title}")
    ph.press("Finish")
    ph.page.wait_for_selector("#home.active")
    ph.page.wait_for_timeout(400)
    p = ph.server()["path"]
    check(p["done"].get("d2b") == day(2) and not any(a["at"] == "d2b" for a in p["again"]), "played again: it is off the list")
    ph.home(9)  # a week without the app
    check("Stop 4" in ph.card() and "Play" in ph.card(), f"after a week away nothing is lost: {ph.card()}")


def treasure(b, keep):
    for s in ("d1", "d2", "d2b", "d2c", "d3", "d4", "d4b", "d5", "d6", "d7"):
        with_stars(keep, s)
    keep["path"] = {"done": {s: day(-10 + k) for k, s in enumerate(("d1", "d2", "d2b", "d2c", "d3", "d4", "d4b", "d5", "d6", "d7"))}, "since": day(-10)}
    keep.setdefault("review", {})["Hindi|homework"] = [{"rid": "hi-digits", "label": "digits", "skill": "count", "day": day(-3)}]
    ph = Phone(b, keep)
    ph.home()
    ph.shot("home")
    check("Treasure" in ph.card() and ph.games() == (2, 0), f"the treasure stop: {ph.card()}")
    ph.begin()
    seen = ph.play(pages=3)
    rids = [s["rid"] for s in seen[:3]]
    ph.close()
    check("Go on" in ph.card(), f"the mix closed half-way: {ph.card()}")
    ph.begin()
    seen = ph.play()
    print("  the mix:", rids, [s.get("rid") for s in seen])
    check(not set(rids) & {s.get("rid") for s in seen}, "what she answered is not asked again")
    check("hi-digits" in rids + [s.get("rid") for s in seen], "her mistake is in it")
    ph.press("Next")
    seen = ph.play(choices={"thing": "cat"})
    check(seen[-1].get("mission"), "two sentences for her notebook")
    ph.press("Finish")
    ph.page.wait_for_selector("#home.active")
    ph.page.wait_for_timeout(700)
    ph.shot("chest")
    check("You found the treasure!" in ph.card(), f"{ph.card()}")
    ph.home()  # closed before she opened it: it waits
    check("You found the treasure!" in ph.card(), "the treasure waits for her")
    ph.page.locator("#today [data-act=chest]").click(force=True)
    ph.page.wait_for_selector(".boxes button")
    ph.page.wait_for_timeout(700)
    ph.page.locator(".boxes button").nth(2).click(force=True)
    ph.page.wait_for_timeout(900)
    ph.shot("box")
    prize = ph.page.evaluate("JSON.parse(localStorage.getItem('progress:" + USER + "')).path.prizes")
    check(list(prize) == ["t1"], f"her sticker: {prize}")
    ph.page.locator(".overlay .done-actions button").click()
    ph.page.wait_for_selector("#book.active")
    check(ph.page.locator(".b-sticker.got").count() == 1, "it is in her book")
    check(ph.page.locator(".b-story").first.locator(".b-line").all_inner_texts() == ["This is my cat.", "It is soft."], "her sentences too")
    ph.shot("book")
    ph.home()
    ph.shot("end")
    check("Well done!" in ph.card() or "New stops are coming soon!" in ph.card(), f"the end of the path: {ph.card()}")
    ph.home(1)
    check("New stops are coming soon!" in ph.card() and "All games" in ph.card(), f"a day later: {ph.card()}")


def devices(b, keep):
    keep = with_stars(keep, "d1", but=["Math|tricks:mt-check"])
    one = Phone(b, keep)
    one.home()
    two = Phone(b)
    two.home()
    one.begin()
    one.play()
    one.press("Finish")
    one.page.wait_for_selector("#home.active")
    one.page.wait_for_timeout(700)
    check(one.server()["path"]["done"].get("d1"), "the first phone finished the stop")
    # the second one still shows the old card: the same game is played there too, and a story is made
    check("Stop 1" in two.card(), "the second phone does not know it yet")
    two.page.evaluate("location.hash = '#/xplay/1/homework/12'")
    two.page.wait_for_selector("#play.active")
    two.play(choices={"thing": "bag"})
    two.press("Map")
    two.page.wait_for_timeout(1200)
    d = two.server()
    check(d["path"]["done"].get("d1") == day(0) and any(s["id"] == "sentences" for s in d["stories"]), "both are joined on the server")
    two.home()
    check("Well done!" in two.card(), f"the second phone shows it: {two.card()}")
    one.home()
    one.page.locator("#bookBtn").click()
    one.page.wait_for_selector("#book.active")
    check("This is my bag." in one.page.locator("#bookBody").inner_text(), "and the first one has the sentences")
    two.page.locator(".stop[data-stop=d2]").click(force=True)
    two.page.wait_for_timeout(300)
    check("Stop 2" in two.card() and "Play" in two.card(), f"a tap on the next stop asks for one more: {two.card()}")


def parent(b, keep):
    ph = Phone(b)
    ph.home()
    ph.shot("home")
    for s in ("d1", "d4", "t1"):
        ph.page.evaluate("(s) => { location.hash = '#/stop/' + s; }", s)
        ph.page.wait_for_selector("#chapter.active .unit")
        ph.page.wait_for_timeout(200)
    ph.shot("stop")
    ph.page.locator("#units .node").first.click()
    ph.page.wait_for_selector("#play.active")
    ph.play()
    check(ph.buttons() != [], f"the parent plays the treasure's mix: {ph.buttons()}")
    child = os.environ.get("CHILD", "tkid4")
    ph.page.goto(f"{BASE}/app/#/report/{child}")
    ph.page.reload()
    ph.page.wait_for_selector("#report.active", timeout=15000)
    ph.page.wait_for_timeout(500)
    text = ph.page.locator("#reportBody").inner_text()
    check("Her path" in text and "Stop 1" in text and "come back in the warm-up" in text, "the report shows the path")
    ph.page.screenshot(path=f"{OUTDIR}/{PART}_report.png", full_page=True)
    ph.page.evaluate("location.hash = '#/map'")
    ph.page.wait_for_selector("#map.active")
    ph.page.locator("#todayBtn").click(force=True)
    ph.page.wait_for_selector("#home.active")
    check(True, "all games, and back to the path")


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge")
    start = json.load(open(os.environ["PROGRESS"], encoding="utf-8")) if os.environ.get("PROGRESS") else {}
    start.pop("saves", 0)
    # the stops, as the game has them
    ctx = browser.new_context()
    ctx.request.post(f"{BASE}/api/login", data={"username": USER, "password": PW})
    pg = ctx.new_page()
    pg.goto(f"{BASE}/app/icon.svg")
    GAMES = pg.evaluate("async () => { const m = await import('/app/lessons/path.js'); return Object.fromEntries(m.STOPS.map((s) => [s.id, s.games])); }")
    ctx.close()
    began = time.time()
    try:
        {"first": first, "hard": hard, "treasure": treasure, "devices": devices, "parent": parent}[PART](browser, start)
    except Exception as e:
        for c in browser.contexts:
            for pg in c.pages:
                pg.screenshot(path=f"{OUTDIR}/{PART}_stopped.png")
        check(False, "STOPPED: " + " | ".join(str(e).strip().splitlines()[:3]))
    browser.close()
print(f"{PART}: {'all right' if not problems else str(len(problems)) + ' wrong'} ({time.time() - began:.0f} s)")
sys.exit(bool(problems))
