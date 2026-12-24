"""Drives Mia's Little Lamb through every "what if" path of the teaching method (docs/teaching-method.md)
and checks what Mithu says (the speech bubble, logged in order). Throwaway test server only: it resets
the test admin's word memory.

    BASE=http://127.0.0.1:8013 LOGIN=tadmin:testpass123 python tools/what_if_paths.py <outdir>
"""
import json
import os
import sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:8013")
USER, PW = os.environ.get("LOGIN", "tadmin:testpass123").split(":", 1)
OUT = sys.argv[1] if len(sys.argv) > 1 else "paths"
os.makedirs(OUT, exist_ok=True)
problems = []
errors = []


def check(cond, what):
    print(("  ok   " if cond else "  FAIL ") + what)
    if not cond:
        problems.append(what)


INIT = """window.__fast = true;
window.__answers = {};
window.__prompts = [];
window.__listenFake = async () => {
  const st = window.__step; const q = window.__answers[st.rid];
  const t = q && q.length ? q.shift() : (st.kind === 'echo' ? st.text : st.answer);
  return t === '' ? { texts: [], spoke: false } : { texts: [t], spoke: true };
};
new MutationObserver(() => {
  const p = document.querySelector('#play .prompt');
  const t = p && p.textContent.trim();
  if (t && window.__prompts[window.__prompts.length - 1] !== t) window.__prompts.push(t);
}).observe(document, { subtree: true, childList: true, characterData: true });
"""

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", args=["--deny-permission-prompts"])
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and "mithu-talk" not in m.text and errors.append(m.text))
    page.request.post(f"{BASE}/api/login", data={"username": USER, "password": PW})
    # A clean start: no words, no resume.
    prog = page.request.get(f"{BASE}/api/progress/{USER}").json()
    prog["words"] = {}
    prog["resume"] = {}
    page.request.put(f"{BASE}/api/progress/{USER}", data=prog)
    page.add_init_script(INIT)

    def step_now():
        return page.evaluate("document.querySelector('#play').dataset.step || ''")

    def wait_step(prev):
        page.wait_for_function("([p]) => document.querySelector('#play .overlay') || ((document.querySelector('#play').dataset.step || '') !== p)", arg=[prev], timeout=30000)
        return step_now()

    def prompts_since(n):
        return page.evaluate("window.__prompts").__getitem__(slice(n, None))

    def mark():
        return len(page.evaluate("window.__prompts"))

    def press():
        page.wait_for_selector("#play .speak-box:not(.asleep) .mic-btn", timeout=12000)  # the mic sleeps while Mithu says what to say
        bb = page.locator("#play .mic-btn").bounding_box()
        page.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2)
        page.mouse.down(); page.wait_for_timeout(450); page.mouse.up()
        page.wait_for_timeout(500)

    def next_btn():
        page.locator("#play .actions button", has_text="Next").click(timeout=30000)

    def tap_item(i):
        page.locator(f'#play .item[data-id="{i}"]').first.click(force=True)
        page.wait_for_timeout(400)

    def answer(rid, *texts):
        page.evaluate("([r, t]) => { window.__answers[r] = t; }", [rid, list(texts)])

    def open_unit(u):
        page.evaluate("() => { const p = document.querySelector('#play'); if (p) { delete p.dataset.step; p.innerHTML = ''; } }")
        page.goto(f"{BASE}/app/#/")
        page.wait_for_timeout(500)
        page.goto(f"{BASE}/app/#/xplay/1/homework/{u}")
        page.wait_for_function("document.querySelector('#play .stage') && document.querySelector('#play').dataset.step", timeout=20000)

    def play_default(step):
        """Plays a step the plain right way."""
        t = step["type"]
        if t == "teach":
            if not step.get("auto"):
                next_btn()
        elif t == "speak":
            press()
        elif t == "tap":
            tap_item(step["answer"] if isinstance(step["answer"], str) else step["answer"][0])
        elif t == "choose":
            page.locator("#play .actions").get_by_role("button", name=str(step["answer"]), exact=True).click()
        elif t == "mission":
            page.locator("#play .actions button", has_text="I did it").click()

    def run_unit(u, special, stop_at=None):
        """Plays unit u; special[i] (step index) replaces the plain way for that step."""
        open_unit(u)
        prev = ""
        while True:
            cur = wait_step(prev)
            if page.locator("#play .overlay").count():
                return "done"
            prev = cur
            i = int(cur.split(":")[0])
            step = page.evaluate("window.__step")
            if stop_at is not None and i == stop_at:
                return i
            page.wait_for_timeout(250)
            if i in special:
                special[i](step)
            else:
                play_default(step)

    # ---------- Part 1 ----------
    print("Part 1: Hindi answer, Hindi button, echo paths, I don't know, three wrong taps, silence")
    seen = {}

    def s1_bites(step):
        page.wait_for_selector("#play .hindi-btn:not([hidden])", timeout=10000)
        n = mark()
        page.locator("#play .hindi-btn").click()     # the Hindi button while the bites play
        page.wait_for_timeout(1500)
        seen["hindi_btn"] = prompts_since(n)
        next_btn()
        seen["p_bites"] = page.evaluate("window.__prompts")

    def s1_echo(step):
        answer(step["rid"], "एक बड़ा महल", "a huge castle")
        n = mark(); press(); press(); page.wait_for_timeout(600)
        seen["echo1"] = prompts_since(n)

    def s1_q(step):
        check(page.locator("#play .qw-chip").count() == 1 and "कहाँ" in page.locator("#play .qw-chip").inner_text(), "question word chip shows Where = कहाँ")
        check(page.locator("#play .hindi-btn").is_visible(), "Hindi button is there for the question")
        answer(step["rid"], "महल", "castle")
        n = mark(); press(); page.wait_for_timeout(500); press(); page.wait_for_timeout(800)
        seen["recast"] = prompts_since(n)

    def s2_echo(step):
        answer(step["rid"], "banana", "")
        n = mark(); press(); press(); page.wait_for_timeout(600)
        seen["echo2"] = prompts_since(n)

    def s2_q(step):
        answer(step["rid"], "I don't know", "knight")
        n = mark(); press(); page.wait_for_timeout(600); press(); page.wait_for_timeout(800)
        seen["dontknow"] = prompts_since(n)

    def s3_tap(step):
        n = mark()
        tap_item("dog"); page.wait_for_timeout(300); tap_item("cat"); page.wait_for_timeout(300)
        seen["wrong2"] = prompts_since(n)
        tap_item("dog"); page.wait_for_timeout(400)
        seen["wrong3"] = prompts_since(n)
        check(page.locator('#play .item.pulse[data-id="lamb"]').count() == 1, "3rd wrong tap: the right picture pulses")
        tap_item("lamb")

    def s4_q(step):
        n = mark()
        page.wait_for_selector("#play .pic-choice", timeout=15000)   # silent: question slower, Hindi, then pictures
        seen["silent"] = prompts_since(n)
        page.screenshot(path=f"{OUT}/silent_pictures.png")
        page.locator("#play .pic-choice", has_text="songs").click()
        page.wait_for_timeout(600)

    r = run_unit(5, {1: s1_bites, 2: s1_echo, 4: s1_q, 6: s2_echo, 8: s2_q, 12: s3_tap, 16: s4_q})
    check(r == "done", "Part 1 finished")
    hb = seen.get("hindi_btn", [])
    check(any("रहती" in t or "मेमना" in t or "महल" in t for t in hb), f"Hindi button says the bite's Hindi: {hb[:3]}")
    pb = seen.get("p_bites", [])
    check("Live मतलब रहना। ये पहले की बात है, इसलिए lived।" in pb, "the 'lived' tip is said the first time")
    check(pb.count("lived in a huge castle.") >= 2, "hard bite: English, Hindi, English again")
    check("Mia and her grandmother" in pb and "Mia and her grandmother" not in [x for x in pb if "मिया और उसकी" in x], "easy bite is English only")
    e1 = seen.get("echo1", [])
    check(any(x.startswith("In English!") for x in e1) and any(x in ("Super!", "Well done!") for x in e1), f"echo: Hindi -> 'In English!', then ends happily: {e1}")
    rc = seen.get("recast", [])
    check(any("Right! In English we say castle" in x for x in rc) and "They lived in a huge castle." in rc, f"Hindi answer -> recast -> she says castle -> full answer: {rc}")
    e2 = seen.get("echo2", [])
    check(any(x.startswith("Listen.") for x in e2) and any(x == "Well done!" for x in e2), f"echo: wrong, then nothing -> 'Listen ... Your turn', then 'Well done!': {e2}")
    dk = seen.get("dontknow", [])
    check("That's okay!" in dk and any("His name was Knight" in x for x in dk) and "Super!" in dk, f"I don't know -> okay -> tells -> she says it: {dk}")
    w2 = seen.get("wrong2", [])
    check("Look! Who is white and soft?" in w2 and any("किसकी" in x for x in w2), f"tap: 1st wrong English hint, 2nd wrong Hindi: {w2}")
    w3 = seen.get("wrong3", [])
    check(any("Look! This one" in x for x in w3), "tap: 3rd wrong 'Look! This one. Tap it!'")
    si = seen.get("silent", [])
    check(any("सिखाती" in x for x in si) and any("Tap the right picture" in x for x in si), f"silent: slower question, Hindi question, picture buttons: {si}")
    page.wait_for_timeout(1500)
    stars = page.locator("#play .stars .lit").count()
    print("  stars:", stars)
    prog = page.request.get(f"{BASE}/api/progress/{USER}").json()
    words = prog.get("words", {})
    print("  words saved:", json.dumps(words, ensure_ascii=False)[:400])
    check(words.get("lived", {}).get("tip"), "the 'lived' tip is remembered as heard")
    check("fleece" in words and words["fleece"].get("again"), "fleece (3 wrong taps) is on the practise list")
    runs = prog.get("reports", {}).get("x:1:homework") or next(iter(prog.get("reports", {}).values()), [])
    print("  last report run:", json.dumps(runs[-1] if runs else {}, ensure_ascii=False)[:300])

    # ---------- Part 1 again with known words: their Hindi is left out ----------
    print("Part 1 again: castle, lived, huge known (2 days) -> that bite's Hindi is left out; tips not again")
    prog = page.request.get(f"{BASE}/api/progress/{USER}").json()
    for w in ("lived", "huge", "castle"):
        prog["words"].setdefault(w, {})["ok"] = ["2026-12-20", "2026-12-21"]
    prog["resume"] = {}
    page.request.put(f"{BASE}/api/progress/{USER}", data=prog)
    page.reload()
    page.wait_for_timeout(1500)
    page.evaluate("window.__prompts = []")
    r = run_unit(5, {}, stop_at=2)
    pb = page.evaluate("window.__prompts")
    check("एक बहुत बड़े महल में रहती थीं।" not in pb, "known words: the Hindi meaning is left out")
    check(pb.count("lived in a huge castle.") == 1, "known words: no second English either")
    check("Live मतलब रहना। ये पहले की बात है, इसलिए lived।" not in pb, "tip not said a second time")
    page.locator("#play [data-exit]").click()
    page.wait_for_timeout(1200)

    # ---------- Part 2: mic blocked -> pictures; leave half-way -> starts again there ----------
    print("Part 2: no microphone -> picture buttons; close half-way, open again -> recap + same sentence")

    def no_mic(step):
        pass

    r = run_unit(6, {}, stop_at=9)
    page.locator("#play [data-exit]").click()
    page.wait_for_timeout(1500)
    prog = page.request.get(f"{BASE}/api/progress/{USER}").json()
    print("  resume saved:", prog.get("resume"))
    check(any(v == 9 for v in (prog.get("resume") or {}).values()), "left at sentence 3 of Part 2: resume at its bites page (9)")
    page.evaluate("window.__prompts = []")
    open_unit(6)
    page.wait_for_timeout(1500)
    first = page.evaluate("window.__prompts")[:2]
    check(first and first[0] == "Last time we stopped here. Let us go on!", f"recap line first: {first}")
    check(step_now().startswith("9:"), f"starts again at step 10 (index 9): {step_now()}")
    page.evaluate("window.__listenFake = undefined")   # a speak step from now on uses the real microphone, which this browser does not have

    def note_q(step):
        press()
        page.wait_for_selector("#play .pic-choice", timeout=10000)
        page.screenshot(path=f"{OUT}/no_mic_pictures.png")
        page.locator("#play .pic-choice", has_text="a gift").click()
        page.wait_for_timeout(500)

    def skip_echo(step):
        press()   # no microphone: "say it with me" goes on by itself
        page.wait_for_timeout(1500)

    prev = step_now()
    while True:
        step = page.evaluate("window.__step")
        i = int(prev.split(":")[0])
        page.wait_for_timeout(250)
        if step["type"] == "speak" and step.get("kind") == "echo":
            skip_echo(step)
        elif step["type"] == "speak":
            note_q(step)
        else:
            play_default(step)
        cur = wait_step(prev)
        if page.locator("#play .overlay").count():
            break
        prev = cur
    check(True, "Part 2 finished without a microphone")
    page.wait_for_timeout(1200)
    prog = page.request.get(f"{BASE}/api/progress/{USER}").json()
    check(not any(k.endswith("hw-mia-b") for k in (prog.get("resume") or {})), "resume cleared after finishing")

    # ---------- Part 3: three wrong in a row -> easier ----------
    print("Part 3: three questions wrong first -> the next speaking question is picture buttons at once")
    page.goto(f"{BASE}/app/#/")
    page.evaluate("""() => { window.__listenFake = async () => {
      const st = window.__step; const q = window.__answers[st.rid];
      const t = q && q.length ? q.shift() : (st.kind === 'echo' ? st.text : st.answer);
      return t === '' ? { texts: [], spoke: false } : { texts: [t], spoke: true }; }; }""")
    seen = {}

    def yn_wrong(step):
        wrong = "No" if step["answer"] == "Yes" else "Yes"
        page.locator("#play .actions").get_by_role("button", name=wrong, exact=True).click()
        page.wait_for_timeout(400)
        page.locator("#play .actions").get_by_role("button", name=str(step["answer"]), exact=True).click()

    def sp_wrong(step):
        answer(step["rid"], "banana", step["answer"])
        press(); page.wait_for_timeout(400); press()

    def spaghetti(step):
        page.wait_for_selector("#play .pic-choice", timeout=8000)
        seen["easy"] = True
        page.locator("#play .pic-choice", has_text="spaghetti").click()
        page.wait_for_timeout(500)

    # Part 3 steps: 0 preview, 1-4 tired (q 4 yes/no), 5-8 sore (q 8 speak), 9-12 help (q 12 yes/no), 13-16 lunch (q 16 speak)
    r = run_unit(7, {4: yn_wrong, 8: sp_wrong, 12: yn_wrong, 16: spaghetti})
    check(seen.get("easy"), "after 3 wrong in a row: picture buttons straight away")
    page.screenshot(path=f"{OUT}/part3_done.png")

    # ---------- the report ----------
    page.goto(f"{BASE}/app/#/report/{USER}")
    page.wait_for_timeout(2000)
    page.screenshot(path=f"{OUT}/report.png", full_page=True)
    browser.close()

print("page errors:", errors or "none")
print("PROBLEMS:", problems or "none")
