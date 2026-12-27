"""Every page of one type in all lessons, one after another (docs/testing.md): for a change in how such a page looks.

    BASE=http://127.0.0.1:8013 LOGIN=tkid1:testpass123 python tools/test_pages.py <outdir> 411x729 match

It plays each page like the robot (test_play.py), without mistakes, screenshots it, and reports what is cut off or too
big for its card, pictures that never come, and page errors. FROM=10 COUNT=10: only some of the pages.
"""
import os
import sys

OUT, SIZE, TYPE = sys.argv[1:4]
sys.argv = ["test_play.py", OUT, SIZE]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import test_play as robot  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

BASE = os.environ.get("BASE", "http://127.0.0.1:8013")
USER, PW = os.environ.get("LOGIN", "tkid1:testpass123").split(":", 1)
FROM, COUNT = int(os.environ.get("FROM", 0)), int(os.environ.get("COUNT", 999))
robot.CLEAN = True
START = """async ([type, from, count]) => {
  const { playUnit, chosen, everyWay } = await import('./engine.js');
  const { LESSONS } = await import('./lessons/index.js');
  const steps = [];
  for (const [key, load] of Object.entries(LESSONS)) {
    const lesson = (await load()).default;
    for (const u of [...lesson.units, { id: 'drill', steps: lesson.drill?.steps || [] }]) for (const page of u.steps) for (const st of everyWay(page)) {
      if (st.type === type) steps.push({ ...chosen(st, {}), where: `${key} ${u.id}` });
    }
  }
  const some = steps.slice(from, from + count);
  playUnit(document.querySelector('#play'), { id: 'pages', title: 'pages', steps: some }, { name: 'Kid', avatar: '', onExit() {}, onAnswer() {}, onPlace() {}, onDone() {} });
  return some.length;
}"""

os.makedirs(OUT, exist_ok=True)
bad, errors = [], []
with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge")
    page = browser.new_page(viewport={"width": robot.W, "height": robot.H})
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.request.post(f"{BASE}/api/login", data={"username": USER, "password": PW})
    page.set_default_timeout(15000)
    page.add_init_script("window.__fast = true; window.__listenFake = async () => ({ texts: [window.__step.text || window.__step.answer], spoke: true });")
    page.goto(f"{BASE}/app/#/")
    page.wait_for_selector("#home.active")
    page.evaluate("document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 'play'))")
    n = page.evaluate(START, [TYPE, FROM, COUNT])
    for k in range(n):
        page.wait_for_function("([k]) => (window.__step || {}).where && document.querySelector('#play').dataset.step.split(':')[0] === k", arg=[str(k)], timeout=15000)
        step = page.evaluate("window.__step")
        page.wait_for_timeout(500)  # the cards have popped in
        try:
            page.wait_for_function(robot.PICTURES_IN, timeout=4000)
        except Exception:
            bad.append(f"{step['where']}: a picture did not come")
        page.screenshot(path=f"{OUT}/{FROM + k:03d}.png")
        bad += [f"{step['where']} ({FROM + k:03d}.png): {e}" for e in page.evaluate(robot.FIND_CUT)]
        robot.act(page, step)
    browser.close()
print(f"{n} pages of type {TYPE} at {SIZE}")
print("\n".join(bad + errors) or "nothing cut off, no errors")
sys.exit(bool(bad or errors))
