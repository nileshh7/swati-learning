"""The start of the game and the saving of her progress on a weak line (docs/progress-data.md), on a throwaway
test server only: it changes the test player's progress.

    BASE=http://127.0.0.1:8013 LOGIN=tkid1:testpass123 python tools/start_and_save.py [folder for screenshots]
    (LOGIN: a test player who is an admin. For a child the story part it opens is still locked.)

1  Each file or answer the first screen needs is missing once: the page tries again by itself, her stars are there.
2  One never comes: after 3 more tries the page says so, with a button that works once the line is back.
3  No internet while the page loads: it says so, and starts by itself when the internet is back.
4  Two saves fail: the app sends again by itself.
5  Every save fails and she closes the app in the middle of a lesson: the next start sends what was kept on the device.
6  She played on another device meanwhile: a page left open, and saves that did not get through, are joined
   with it. No stars, words or played sessions are lost on either side.
"""
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:8013")
USER, PW = os.environ.get("LOGIN", "tkid1:testpass123").split(":", 1)
OUT = sys.argv[1] if len(sys.argv) > 1 else None   # a folder for screenshots
HAVE = {"lessonStars": {"English|homework": {"hw-1": 3}, "English|reading-ladder": {"bd-1": 3, "bd-2": 2}},
        "words": {"guitar": {"ok": ["2026-12-20"], "told": "2026-12-19"}},
        "reports": {"English|homework": [{"date": "2026-12-20T10:00:00.000Z", "unit": "one", "log": []}]}, "resume": {}}
STARS = "8"
NEEDED = ["style.css", "app.js", "engine.js", "lessons/index.js", "lessons/english-homework.js", "catalog.json", "/api/me", f"/api/progress/{USER}"]
problems = []


def check(cond, what):
    print(("  ok   " if cond else "  FAIL ") + what)
    if not cond:
        problems.append(what)


class Phone:
    """One browser with its own memory, logged in as the test player."""

    def __init__(self, browser):
        self.ctx = browser.new_context(viewport={"width": 390, "height": 844})
        self.ctx.add_init_script("window.__fast = true;")
        self.api = self.ctx.request
        assert self.api.post(f"{BASE}/api/login", data={"username": USER, "password": PW}).ok
        self.page = self.ctx.new_page()

    def server(self):
        return self.api.get(f"{BASE}/api/progress/{USER}").json()

    def put(self, **parts):
        assert self.api.put(f"{BASE}/api/progress/{USER}", data={**self.server(), **parts}).ok

    def open(self, where="#/"):
        self.page.goto(f"{BASE}/app/{where}", wait_until="commit")

    def home_up(self, seconds):
        try:
            self.page.wait_for_selector("#home.active", timeout=seconds * 1000)
            return True
        except Exception:
            return False

    def stars(self):
        return self.page.locator("#starCount").text_content()

    def second_page(self):
        """Opens a story part and goes to its second page: her place there is kept."""
        self.open("#/x/1/homework")
        self.page.locator(".unit", has_text="Mia's Little Lamb 1").first.click(force=True)
        self.page.locator("#play .actions button", has_text="Next").click(timeout=20000)
        self.page.wait_for_function("(document.querySelector('#play').dataset.step || '').startsWith('1:')", timeout=20000)

    def new_page(self):
        """The app is closed, without the back button, and opened again."""
        self.page.close()
        self.page = self.ctx.new_page()

    def refuse_saves(self, times):
        self.refused = 0

        def handler(route):
            if route.request.method != "PUT" or self.refused >= times:
                return route.continue_()
            self.refused += 1
            route.fulfill(status=500, body="{}")

        self.page.route("**/api/progress/*", handler)

    def unsent(self):
        return self.page.evaluate(f"() => JSON.parse(localStorage.getItem('unsent:{USER}') || 'null')")

    def says_so(self, seconds):
        try:
            self.page.wait_for_selector("#wait button", timeout=seconds * 1000)
            return True
        except Exception:
            return False


def hides(url, what):
    return url.split("?")[0].endswith("/" + what.strip("/"))


def missing_once(what, how):
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge")
        ph = Phone(b)
        gone = []

        def handler(route):
            if gone or route.request.method != "GET":
                return route.continue_()
            gone.append(1)
            route.abort() if how == "cut off" else route.fulfill(status=503, body="busy")

        ph.page.route(lambda url: hides(url, what), handler)
        t = time.time()
        ph.open()
        up = ph.home_up(12)
        out = (bool(gone) and up and ph.stars() == STARS, f"{what} {how} once: the game came after {time.time() - t:.1f} s with {ph.stars() if up else 'no'} stars")
        b.close()
        return out


def never_comes(what):
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge")
        ph = Phone(b)
        back, tries = [], []

        def handler(route):
            if back:
                return route.continue_()
            tries.append(1)
            route.abort()

        ph.page.route(lambda url: hides(url, what), handler)
        ph.open()
        said = ph.says_so(25)
        if OUT and said:
            ph.page.screenshot(path=f"{OUT}/no_net_{what.strip('/').replace('/', '-')}.png")
        n = len(tries)
        back.append(1)
        if said:
            ph.page.click("#wait button")
        up = ph.home_up(8)
        out = (said and n == 4 and up and ph.stars() == STARS, f"{what} never comes: {n} tries, then it says so; the button starts the game")
        b.close()
        return out


def no_internet():
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge")
        ph = Phone(b)

        def handler(route):   # the line goes away while the lessons are on their way
            ph.ctx.set_offline(True)
            route.abort()

        ph.page.route(lambda url: hides(url, "catalog.json"), handler, times=1)
        ph.open()
        said = ph.says_so(12)
        ph.ctx.set_offline(False)
        out = (said and ph.home_up(8) and ph.stars() == STARS, "no internet while loading: it says so, and starts by itself when the internet is back")
        b.close()
        return out


with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    Phone(b).put(**HAVE)
    b.close()

print("1-3: something does not arrive")
jobs = [(missing_once, w, "cut off") for w in NEEDED] + [(missing_once, w, "refused") for w in NEEDED[-3:]]
jobs += [(never_comes, w) for w in ("style.css", "engine.js", f"/api/progress/{USER}")] + [(no_internet,)]
with ThreadPoolExecutor(4) as pool:
    for ok, what in pool.map(lambda j: j[0](*j[1:]), jobs):
        check(ok, what)

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    one, two = Phone(b), Phone(b)
    until = lambda fn, seconds: any(fn() or time.sleep(0.5) for _ in range(seconds * 2))
    check(two.server()["lessonStars"] == HAVE["lessonStars"] and two.server()["words"] == HAVE["words"], "nothing above changed her progress")

    print("4: two saves fail")
    one.refuse_saves(2)
    one.second_page()
    one.page.go_back()
    check(until(lambda: one.server()["resume"], 25) and one.refused == 2, f"it got through by itself after {one.refused} refused saves")
    check(until(lambda: one.unsent() is None, 5), "nothing is left unsent on the device")

    # Her progress is over 60 kB here: a smaller one is sent in a way that goes on when the page is gone (keepalive),
    # and a test cannot stop that one. (What-if test closed-maths checks it.)
    print("5: every save fails and she closes the app")
    two.put(**HAVE, review={"filler": [{"label": "x" * 61000}]})
    one.new_page()
    one.refuse_saves(99)
    one.second_page()
    check(until(lambda: one.unsent(), 10), "her place is kept on the device, marked unsent")
    one.page.evaluate("Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
    check(until(lambda: one.refused, 10), "she puts the phone away: it tries to send it")
    one.new_page()
    check(not two.server()["resume"], "the server does not have it yet")
    one.open()
    check(one.home_up(8) and until(lambda: one.server()["resume"] and one.unsent() is None, 5), "the next start sent it")

    print("6: two devices")
    two.put(**HAVE, review={})
    one.page.reload()
    one.home_up(8)
    more = {**HAVE["lessonStars"], "English|homework": {"hw-1": 3, "hw-2": 3}}
    two.put(lessonStars=more, words={"guitar": {"ok": ["2026-12-20", "2026-12-24"], "told": "2026-12-19"}})
    one.page.evaluate("() => { const now = Date.now; Date.now = () => now() + 31000; document.dispatchEvent(new Event('visibilitychange')); }")   # it asks at most every 30 s
    one.page.wait_for_timeout(1500)
    check(one.home_up(8) and one.stars() == "11", f"a page left open shows the new stars when she comes back to it ({one.stars()})")

    # saves that did not get through on the phone, and the PC saved since. A lesson begun at 9:00 is in both: the
    # server has it until 9:05, the phone until 9:10.
    begun = lambda minute, answers: {"start": "2026-12-25T09:00:00.000Z", "date": f"2026-12-25T09:{minute:02}:00.000Z", "unit": "begun", "log": [{"label": "q", "ok": True}] * answers, "quit": True}
    old = two.server()
    phone = {**old, "lessonStars": {**more, "English|homework": {"hw-1": 3, "hw-2": 2, "hw-3": 1}}, "words": {**old["words"], "doll": {"ok": ["2026-12-25"]}},
             "reports": {"English|homework": [*old["reports"]["English|homework"], begun(10, 2), {"date": "2026-12-25T10:00:00.000Z", "unit": "two", "log": []}]}}
    one.page.evaluate("([u, p]) => { localStorage.setItem('progress:' + u, JSON.stringify(p)); localStorage.setItem('unsent:' + u, JSON.stringify({ base: p.saves })); }", [USER, phone])
    two.put(lessonStars={**more, "Math|homework": {"m-1": 2}}, words={**old["words"], "puppy": {"ok": ["2026-12-24"]}},
            reports={"English|homework": [*old["reports"]["English|homework"], begun(5, 1)], "Math|homework": [{"date": "2026-12-24T10:00:00.000Z", "unit": "m", "log": []}]})
    one.page.reload()
    up = one.home_up(8)
    now = one.server()
    check(up and one.stars() == "14" and now["lessonStars"]["English|homework"] == {"hw-1": 3, "hw-2": 3, "hw-3": 1}, f"the next start shows the stars of both ({one.stars()})")
    check(set(now["words"]) == {"guitar", "doll", "puppy"} and len(now["words"]["guitar"]["ok"]) == 2, f"the words of both are kept ({sorted(now['words'])})")
    check([len(now["reports"].get(k, [])) for k in ("English|homework", "Math|homework")] == [3, 1], "the played sessions of both are kept")
    check([len(r["log"]) for r in now["reports"]["English|homework"] if r["unit"] == "begun"] == [2], "a session that is in both is kept once, in its later state")
    check(one.unsent() is None, "nothing is left unsent")

    # an old copy of the app (or an empty one) cannot take stars away
    one.api.put(f"{BASE}/api/progress/{USER}", data={"lessonStars": {}, "words": {}, "reports": {}})
    after = one.server()
    check(all(after[k] == now[k] for k in ("lessonStars", "words", "reports")), "an empty copy takes nothing away")
    two.put(lessonStars={}, words={}, reports={}, resume={})
    b.close()

print("PROBLEMS:", problems or "none")
sys.exit(bool(problems))
