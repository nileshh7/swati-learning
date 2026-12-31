"""The robot: plays every part of a lesson, screenshots each page, reports stars, emojis on screen, buttons
or words that run off the screen or out of their card, pictures that never come, and page errors (docs/testing.md). The first answer of
each question is wrong on purpose.

    BASE=http://127.0.0.1:8013 LOGIN=tadmin:testpass123 SETTLE=900 python tools/test_play.py <outdir> 390x844 x:1:homework

START=5 COUNT=2 plays only 2 parts from the 6th on, so a long lesson can be split over several runs at
the same time (each with its own LOGIN and outdir). CHOICE=1: which one it takes where she may choose (0, 1 or 2;
on each next page the next one). WRONG=1: a wrong answer first in every tap and choose question, with a screenshot of
Mithu's help.
"""
import os
import re
import sys
from playwright.sync_api import sync_playwright

CLEAN = False  # test_path.py plays with this module: then without the mistakes on purpose
OUT = sys.argv[1]
W, H = (int(v) for v in sys.argv[2].split("x"))
CH = sys.argv[3] if len(sys.argv) > 3 else "0"
MISTAKE = {"done": False}
BASE = os.environ.get("BASE", "http://localhost:8000")
LOGIN = os.environ.get("LOGIN", "test:1234").split(":")
PROPS = {"box", "table", "shelf", "scale", "cone", "plate"}
errors = []
CHOICE = {"next": int(os.environ.get("CHOICE", 0))}
START, COUNT = int(os.environ.get("START", 0)), int(os.environ.get("COUNT", 99))
EMOJI_FOUND = {}
CUT_OFF = {}
# A button or a line of text outside the window, or a word wider than its card.
FIND_CUT = r"""() => {
  const out = [];
  const name = (el) => `${el.className || el.tagName} "${el.textContent.trim().slice(0, 30)}"`;
  document.querySelectorAll('#play .play-bar button, #play .bubble, #play .talk-btns button, #play .actions button, #play .actions .say-line, #play .m-slot, #play .mic-label').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || getComputedStyle(el).visibility === 'hidden') return;
    if (r.bottom > innerHeight + 2 || r.right > innerWidth + 2 || r.left < -2 || r.top < -2) out.push('off the screen: ' + name(el));
  });
  document.querySelectorAll('#play .shape.card, #play .m-tile, #play .m-slot, #play .bubble').forEach((el) => {
    const box = el.getBoundingClientRect();
    if (box.width) for (const t of el.querySelectorAll('b, small, span')) {
      const range = document.createRange(); range.selectNodeContents(t);
      const r = range.getBoundingClientRect();
      // the line boxes are a little taller than the letters
      if (r.width > box.width + 1 || r.height > box.height + 0.4 * parseFloat(getComputedStyle(t).fontSize)) { out.push('too big for its card: ' + name(el)); break; }
    }
  });
  return [...new Set(out)];
}"""
# Every picture on the page is loaded and has popped in.
PICTURES_IN = """() => [...document.querySelectorAll('#play .stage img, #play .actions img')].every((m) => m.complete && m.naturalWidth)"""
FIND_EMOJI = r"""() => { const t = document.body.innerText; return [...new Set(t.match(/\p{Extended_Pictographic}|[0-9]\uFE0F?\u20E3|#[a-z][a-z-]+/gu) || [])]; }"""

STROKES = {
    "b": ["M175 45 L175 228", "M175 174 C188 138 256 128 258 180 C260 232 200 240 175 212"],
    "d": ["M240 152 C222 126 146 128 144 180 C142 232 214 240 240 212", "M240 45 L240 228"],
}


def screen_pts(page, d, reverse=False):
    pts = page.evaluate("""([d]) => {
      const svg = document.querySelector('#play svg.trace');
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.appendChild(p);
      const len = p.getTotalLength(), m = svg.getScreenCTM(), out = [];
      for (let l = 0; l <= len; l += 6) { const q = p.getPointAtLength(l); out.push([q.x * m.a + q.y * m.c + m.e, q.x * m.b + q.y * m.d + m.f]); }
      const q = p.getPointAtLength(len); out.push([q.x * m.a + q.y * m.c + m.e, q.x * m.b + q.y * m.d + m.f]);
      p.remove(); return out; }""", [d])
    return pts[::-1] if reverse else pts


def draw(page, pts):
    page.mouse.move(*pts[0]); page.mouse.down()
    for x, y in pts[1:]:
        page.mouse.move(x, y)
    page.mouse.up()


def trace_step(page, step):
    strokes = STROKES[step["letter"]]
    rounds = len(step.get("levels") or ["full", "full", "dotted", "dotted", "thin"])
    start = page.evaluate("document.querySelector('#play').dataset.step")
    for r in range(rounds):
        for si, d in enumerate(strokes):
            page.wait_for_function("document.querySelectorAll('#play .trace-dot').length === 1", timeout=30000)
            if r == 1 and si == 0 and not MISTAKE.get("trace") and not CLEAN:
                MISTAKE["trace"] = True
                draw(page, screen_pts(page, d, reverse=True))  # wrong way: must not count
                page.wait_for_timeout(300)
                assert page.locator("#play .trace-dot").count() == 1, "backwards stroke was accepted"
            draw(page, screen_pts(page, d))
            page.wait_for_timeout(120)
        if r < rounds - 1:
            page.wait_for_function("document.querySelectorAll('#play .trace-dot').length === 1 || document.querySelector('#play').dataset.step !== '" + start + "'", timeout=30000)


def act(page, step):
    t = step["type"]
    q = lambda i: page.locator(f'#play .item[data-id="{i}"]').first
    choose = lambda a: page.locator("#play .actions").get_by_role("button", name=str(a), exact=True).click()
    if os.environ.get("WRONG") and t in ("tap", "choose") and step.get("rid"):
        right = step["answer"] if isinstance(step["answer"], list) else [step["answer"]]
        if t == "choose":
            page.locator("#play .actions .btn-choice").filter(has_not_text=re.compile(f"^{re.escape(str(right[0]))}$")).first.click()
        else:
            q(next(it["id"] for it in step["scene"] if not it.get("p") and it["id"] not in right and it.get("for") not in right and it.get("shape") not in PROPS)).click(force=True)
        page.wait_for_timeout(500)
        page.screenshot(path=f"{OUT}/wrong_{page.evaluate("location.hash.split('/').pop() + '_' + document.querySelector('#play').dataset.step.split(':')[0]")}_{t}.png")
        page.wait_for_timeout(400)
    if t == "trace":
        trace_step(page, step)
    elif t == "pick":  # she chooses: no answer is wrong
        page.wait_for_selector("#play .stage:not(.asleep)", timeout=12000)
        ids = list(step["lines"])
        q(ids[CHOICE["next"] % len(ids)]).click(force=True)
        CHOICE["next"] += 1
    elif t == "speak":
        start = page.evaluate("document.querySelector('#play').dataset.step")
        for _ in range(4):   # first try is wrong on purpose (see __listenFake), then right
            page.wait_for_selector("#play .speak-box:not(.asleep) .mic-btn, #play .pic-choice", timeout=12000)  # the mic sleeps while Mithu says what to say
            if page.locator("#play .pic-choice").count():  # after some mistakes a question to speak is picture buttons at once
                page.locator("#play .pic-choice", has_text=step["tapBackup"][0][0]).click()
                break
            bb = page.locator("#play .mic-btn").bounding_box()
            page.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2); page.mouse.down(); page.wait_for_timeout(450); page.mouse.up()
            if step.get("kind") == "frame":  # after her sentence (or after they said it together) she goes on with Next
                page.wait_for_timeout(500)
                if page.locator("#play .speak-box.said").count():
                    page.wait_for_selector("#play .speak-box .btn-go", timeout=6000)
                    page.screenshot(path=f"{OUT}/{step['rid']}_said.png")
                    page.locator("#play .speak-box .btn-go").click()
                else:
                    page.screenshot(path=f"{OUT}/{step['rid']}_with.png")
            try:
                page.wait_for_function("([s]) => document.querySelector('#play .overlay') || document.querySelector('#play').dataset.step !== s", arg=[start], timeout=1500)
                break
            except Exception:
                pass
    elif t == "story":
        page.locator("#play .actions .btn-go").click(timeout=20000)  # its lines are read first; Next, or "I did it"
    elif t == "make":
        page.wait_for_selector("#play .make-box:not(.asleep)", timeout=12000)
        words = [p["text"] for p in step["parts"] if not p.get("given")] + ["."]
        tiles = lambda: page.evaluate("[...document.querySelectorAll('#play .m-pool .m-tile')].map((b) => b.dataset.w)")
        piece = lambda w: page.locator("#play .m-pool .m-tile").nth(tiles().index(w)).click()
        for w in () if CLEAN else (words[-1], words[1]):  # the full stop first, then the wrong piece: neither may go in
            piece(w)
            page.wait_for_timeout(150)
        assert len(tiles()) == len(words), "a wrong piece went into the sentence"
        for k, w in enumerate(words):
            piece(w)
            page.wait_for_timeout(120)
            if k == 1 and not CLEAN:
                page.wait_for_timeout(500)
                page.screenshot(path=f"{OUT}/{step['rid']}_half.png")
    elif t == "teach":
        if not step.get("auto"):
            page.locator("#play .actions button", has_text="Next").click()
    elif t == "mission":
        page.locator("#play .actions button", has_text="I did it").click()
    elif t == "choose":
        choose(step["answer"])
    elif t == "count":
        for it in step["scene"]:
            if not it.get("p") and it.get("shape") not in PROPS:
                q(it["id"]).click(force=True)
                page.wait_for_timeout(60)
        page.wait_for_selector("#play .actions button", timeout=5000)
        choose(step["answer"])
    elif t == "sentence":
        for w in step["answer"]:
            page.locator("#play .s-pool").get_by_role("button", name=w, exact=True).first.click()
            page.wait_for_timeout(40)
        page.locator("#play .s-btns button", has_text="Check").click()
    elif t == "blend":
        for k in range(len(step["word"])):
            q(f"L{k}").click(force=True)
            page.wait_for_timeout(80)
        page.wait_for_function("getComputedStyle(document.querySelector('#play .item[data-id^=P_]')).opacity === '1'", timeout=5000)
        page.wait_for_timeout(200)
        q(f"P_{step['answer']}").click(force=True)
    elif t == "tap":
        ans = step["answer"] if isinstance(step["answer"], list) else [step["answer"]]
        if step.get("skill") == "bd" and not MISTAKE["done"] and not CLEAN and not step.get("all"):
            other = "Ld" if ans[0] == "Lb" else "Lb"
            if q(other).count():  # not every b / d question has both letters
                MISTAKE["done"] = True
                q(other).click(force=True)
                page.wait_for_timeout(500)
        for a in (ans if step.get("all") else ans[:1]):
            (q(f"n-{a}") if q(f"n-{a}").count() else q(a)).click(force=True)  # the word under a picture counts too
            page.wait_for_timeout(150)
    elif t == "order":
        for a in step["order"]:
            q(a).click(force=True)
            page.wait_for_timeout(150)
    elif t == "match":
        page.wait_for_selector("#play .stage:not(.asleep)", timeout=12000)  # asleep while something new is explained
        for k in range(len(step["pairs"])):
            q(f"L{k}").click(force=True)
            q(f"R{k}").click(force=True)
            page.wait_for_timeout(100)
    elif t == "hop":
        for _ in range(step["steps"]):
            page.locator("#play .actions button", has_text="Hop").click()
            page.wait_for_timeout(150)
    elif t == "build":
        tens, ones = divmod(step["target"], 10)
        if step.get("start"):  # some sticks are there already
            tens, ones = 0, step["target"] - 10 * step["start"][0] - step["start"][1]
        if step.get("mode") == "abacus":
            box = q("ab").bounding_box()
            for n, fx in ((tens, 0.3), (ones, 0.7)):
                for _ in range(n):
                    page.mouse.click(box["x"] + box["width"] * fx, box["y"] + box["height"] * 0.5)
                    page.wait_for_timeout(60)
        else:
            for n, src in ((tens, "srcT"), (ones, "srcO")):
                for _ in range(n):
                    q(src).click(force=True)
                    page.wait_for_timeout(60)
        page.wait_for_timeout(200)
        page.screenshot(path=f"{OUT}/built_{step['target']}_{step.get('mode', 'sticks')}.png")
        page.locator("#play .actions button", has_text="Check").click()
    elif t == "drag":
        st = page.locator("#play .stage").bounding_box()
        it = q(step["item"]).bounding_box()
        z = step["zone"]
        tx, ty = (min(z["x2"] + 12, 95), 74) if z.get("out") else ((z["x1"] + z["x2"]) / 2, (z["y1"] + z["y2"]) / 2)
        page.mouse.move(it["x"] + it["width"] / 2, it["y"] + it["height"] / 2)
        page.mouse.down()
        page.mouse.move(st["x"] + st["width"] * tx / 100, st["y"] + st["height"] * ty / 100, steps=8)
        page.mouse.up()


def play_all(page):
    page.goto((f"{BASE}/app/#/x/{CH.split(':')[1]}/{CH.split(':')[2]}" if CH.count(":") == 2 else f"{BASE}/app/#/x/1/{CH[2:]}") if CH.startswith("x:") else f"{BASE}/app/#/chapter/0/0/{CH}")
    page.wait_for_selector("#chapter.active .unit")
    page.wait_for_timeout(500)
    page.screenshot(path=f"{OUT}/chapter.png")
    page.locator(".unit").nth(START).click(force=True)

    u = START
    while True:
        prev = None
        while True:
            page.wait_for_function(
                "([p]) => document.querySelector('#play .overlay') || (document.querySelector('#play').dataset.step && document.querySelector('#play').dataset.step !== p)",
                arg=[prev or ""], timeout=30000)
            if page.locator("#play .overlay").count():
                break
            cur = page.evaluate("document.querySelector('#play').dataset.step")
            step = page.evaluate("window.__step")
            prev = cur
            i = int(cur.split(":")[0])
            if step["type"] == "teach" and not step.get("auto"):
                page.wait_for_selector("#play .actions button", timeout=30000)
            else:
                page.wait_for_timeout(int(os.environ.get("SETTLE", "300")))
            try:  # the robot is faster than the pictures; one that never comes is a fault
                page.wait_for_function(PICTURES_IN, timeout=4000)
            except Exception:
                errors.append(f"unit {u+1} step {i+1}: a picture did not come")
            page.screenshot(path=f"{OUT}/u{u+1:02d}_s{i+1:02d}_{step['type']}.png")
            for e in page.evaluate(FIND_EMOJI):
                EMOJI_FOUND.setdefault(e, f"unit {u+1} step {i+1} {step.get('label') or step.get('say', '')[:40]}")
            for e in page.evaluate(FIND_CUT):
                CUT_OFF.setdefault(e, f"unit {u+1} step {i+1} {step['type']}")
            act(page, step)
        page.wait_for_timeout(1300)
        if u == START: page.screenshot(path=f"{OUT}/done.png")
        print(f"unit {u+1}: stars {page.locator('#play .stars .lit').count()}")
        btn = page.locator("#play .done-actions button", has_text="Next")
        if not btn.count() or u + 1 >= START + COUNT:
            page.locator("#play .done-actions button", has_text="Map").click()
            break
        btn.click()
        page.wait_for_selector("#play .overlay", state="detached")
        u += 1
    page.wait_for_selector("#chapter.active .unit")
    page.wait_for_timeout(600)
    page.screenshot(path=f"{OUT}/chapter_after.png")
    if os.environ.get("COLLECT"):
        said = page.evaluate("[...window.__said]")
        with open(os.environ["COLLECT"], "a", encoding="utf-8") as f:
            f.write("\n".join(said) + "\n")
        print("collected", len(said))
    page.goto(f"{BASE}/app/#/")
    page.wait_for_timeout(800)
    page.screenshot(path=f"{OUT}/home.png")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        page = browser.new_page(viewport={"width": W, "height": H})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.on("requestfailed", lambda r: errors.append("failed " + r.url + " " + str(r.failure)))
        page.request.post(f"{BASE}/api/login", data={"username": LOGIN[0], "password": LOGIN[1]})
        page.add_init_script(("window.__collect = true; window.__said = new Set();" if os.environ.get("COLLECT") else "") + ("window.__long = true;" if os.environ.get("LONG") else "") + ("window.__offtopic = true;" if os.environ.get("OFFTOPIC") else "") + """window.__fast = true;
          window.__tries = {};
          window.__listenFake = async () => {
            const st = window.__step; const n = (window.__tries[st.rid] = (window.__tries[st.rid] || 0) + 1);
            const t = n === 1 && window.__offtopic && st.kind === 'tell' ? "I don't know" : n === 1 && st.kind !== 'tell' ? 'banana' : st.kind === 'read' || st.kind === 'frame' ? st.text : st.kind === 'answer' ? st.answer : (window.__long ? 'once upon a time there was a little brown puppy who lived with a kind family and one day he ran after a red ball into the big park and he could not find his way home so he sat under a tree and cried' : 'the little puppy was lost in the park');
            return { texts: [t], spoke: true };
          };
          localStorage.setItem('account', JSON.stringify('test'));""")
        try:
            play_all(page)
        except Exception as e:   # say why, with a picture of what was on the screen
            page.screenshot(path=f"{OUT}/stopped.png")
            errors.append("THE ROBOT STOPPED: " + str(e).strip().splitlines()[0])
        browser.close()
    print("emojis on screen:", EMOJI_FOUND or "none")
    print("cut off:", CUT_OFF or "none")
    print("errors:", errors or "none")
    sys.exit(bool(errors or CUT_OFF or EMOJI_FOUND))


if __name__ == "__main__":
    main()
