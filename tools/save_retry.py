"""Progress saving checks (docs/progress-data.md), on a throwaway test server only: it resets the
test account's word memory.

    BASE=http://127.0.0.1:8013 LOGIN=tadmin:testpass123 python tools/save_retry.py

A  the first two saves fail (500): the app sends again by itself and the third gets through.
B  every save fails, she closes the app: the next start sends the unsent progress.
C  the same, but another device saved in between: the old copy is dropped, the newer progress stays.
The save is made by Mia's Little Lamb 1, whose first page plays the tip for "lived" (a word memory change).
"""
import os
import time
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:8013")
USER, PW = os.environ.get("LOGIN", "tadmin:testpass123").split(":", 1)
problems = []


def check(cond, what):
    print(("  ok   " if cond else "  FAIL ") + what)
    if not cond:
        problems.append(what)


def wait_until(fn, seconds):
    end = time.time() + seconds
    while time.time() < end:
        if fn():
            return True
        time.sleep(0.5)
    return False


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge")
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    ctx.add_init_script("window.__fast = true;")
    api = ctx.request
    api.post(f"{BASE}/api/login", data={"username": USER, "password": PW})
    server = lambda: api.get(f"{BASE}/api/progress/{USER}").json()

    def reset():
        prog = server()
        prog["words"], prog["resume"] = {}, {}
        api.put(f"{BASE}/api/progress/{USER}", data=prog)

    def open_mia(page):
        page.goto(f"{BASE}/app/#/")
        page.wait_for_timeout(400)
        page.goto(f"{BASE}/app/#/x/1/homework")
        page.locator(".unit", has_text="Mia's Little Lamb 1").first.click(force=True)
        page.wait_for_function("document.querySelector('#play') && document.querySelector('#play').dataset.step", timeout=20000)

    local_has_tip = lambda page: page.evaluate(f"() => !!(JSON.parse(localStorage.getItem('progress:{USER}') || '{{}}').words || {{}}).lived")
    unsent = lambda page: page.evaluate(f"() => JSON.parse(localStorage.getItem('unsent:{USER}') || 'null')")

    print("A: two failed saves, then it gets through by itself")
    reset()
    page = ctx.new_page()
    fails = {"n": 0}

    def flaky(route):
        if route.request.method == "PUT" and fails["n"] < 2:
            fails["n"] += 1
            route.fulfill(status=500, body="{}")
            return
        route.continue_()

    page.route("**/api/progress/*", flaky)
    open_mia(page)
    got = wait_until(lambda: "lived" in (server().get("words") or {}), 45)
    check(fails["n"] == 2, f"two saves were refused ({fails['n']})")
    check(got, "the word memory reached the server after the retries")
    check(wait_until(lambda: unsent(page) is None, 5), "nothing is left unsent on the device")
    page.close()

    print("B: every save fails, the app is closed, the next start sends it")
    reset()
    page = ctx.new_page()
    page.route("**/api/progress/*", lambda r: r.fulfill(status=500, body="{}") if r.request.method == "PUT" else r.continue_())
    open_mia(page)
    check(wait_until(lambda: local_has_tip(page) and unsent(page), 20), "the change is kept on the device, marked unsent")
    page.close()
    check("lived" not in (server().get("words") or {}), "the server does not have it yet")
    page = ctx.new_page()
    page.goto(f"{BASE}/app/#/")
    check(wait_until(lambda: "lived" in (server().get("words") or {}), 15), "the next start sent the unsent progress")
    check(wait_until(lambda: unsent(page) is None, 5), "and cleared the unsent mark")
    page.close()

    print("C: another device saved in between: the old device copy is dropped")
    reset()
    page = ctx.new_page()
    page.route("**/api/progress/*", lambda r: r.fulfill(status=500, body="{}") if r.request.method == "PUT" else r.continue_())
    open_mia(page)
    check(wait_until(lambda: local_has_tip(page) and unsent(page), 20), "the change is kept on the device, marked unsent")
    page.close()
    prog = server()
    prog["words"] = {"other-device": {"ok": ["2026-12-01"]}}
    api.put(f"{BASE}/api/progress/{USER}", data=prog)  # another device saves
    page = ctx.new_page()
    page.goto(f"{BASE}/app/#/")
    page.wait_for_timeout(4000)
    words = server().get("words") or {}
    check("other-device" in words and "lived" not in words, f"the newer progress stayed ({sorted(words)})")
    check(unsent(page) is None, "the old unsent copy was dropped")
    page.close()
    reset()
    browser.close()

print("PROBLEMS:", problems or "none")
