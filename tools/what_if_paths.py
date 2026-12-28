"""Plays the story parts the way a real child does (wrong, silent, in Hindi, "I don't know", no microphone,
closed half-way) and checks what Mithu says and does (docs/teaching-method.md). Throwaway test server only: it
replaces the word memory, the saved places and the stars of the player it logs in as.

    BASE=http://127.0.0.1:8013 LOGIN=tkid1:testpass123 python tools/what_if_paths.py <outdir> answers

The parts do not depend on each other, so run them at the same time, each with its own LOGIN. easier and
closed-levels need a child (the parent's report shows only children), the others an admin (nothing is locked):
    answers   Mia 1: a Hindi answer, a sentence built wrong, "I don't know", three wrong taps, silence, the
              Hindi button and the speaker
    words     known words lose their Hindi; words that come back; closed on the first page
    nomic     Mia 2 from a saved place, without a microphone, to the end
    easier    Mia 4: three wrong in a row, then speaking questions are picture buttons at once
    closed-story, closed-ladder, closed-maths, closed-levels
              the phone is locked or the app is closed in the middle of a lesson, without the back button: next
              time it goes on at that page, with what she answered until then
"""
import os
import re
import sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:8013")
USER, PW = os.environ.get("LOGIN", "tkid1:testpass123").split(":", 1)
OUT, PART = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
LESSON, LADDER = "English|homework", "English|reading-ladder"
MATHS, LEVELS = "Math|1_Pre-number_Concepts.pdf", "English|sentence-check"
MIA1, MIA2, MIA3, MIA4 = 5, 6, 7, 8  # places of the parts in the homework list
RECAP = "Last time we stopped here. Let us go on!"
PAST_TENSE = "Past tense मतलब भूतकाल, जो बात हो चुकी है।"
CAPITAL = "हर sentence capital letter से शुरू होता है, और full stop पर ख़त्म होता है।"
problems, errors = [], []


def check(cond, what):
    print(("  ok   " if cond else "  FAIL ") + what)
    if not cond:
        problems.append(what)


INIT = """window.__fast = true;
window.__answers = {}; window.__prompts = []; window.__spoken = []; window.__byStep = [];
window.__cutAt = {}; // a line: the Hindi button is pressed while Mithu is saying it
window.__spoken.push = function (t) {
  window.__byStep.push([document.querySelector('#play').dataset.step, t]);
  const n = Array.prototype.push.call(this, t);
  if (window.__cutAt[t]) { delete window.__cutAt[t]; document.querySelector('#play .hindi-btn').click(); }
  return n;
};
window.__listenFake = async () => {
  const st = window.__step; const q = window.__answers[st.rid];
  const t = q && q.length ? q.shift() : (st.kind === 'echo' ? st.text : st.answer);
  return t === '' ? { texts: [], spoke: false } : { texts: [t], spoke: true };
};
new MutationObserver(() => {
  const t = document.querySelector('#play .prompt')?.textContent.trim();
  if (t && window.__prompts[window.__prompts.length - 1] !== t) window.__prompts.push(t);
}).observe(document, { subtree: true, childList: true, characterData: true });
"""

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", args=["--deny-permission-prompts"])
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.request.post(f"{BASE}/api/login", data={"username": USER, "password": PW})
    page.add_init_script(INIT)

    progress = lambda: page.request.get(f"{BASE}/api/progress/{USER}").json()

    def parents_report():
        """The parent's page about this player, in a browser of its own. (Only children are in the report.)"""
        parent = browser.new_page(viewport={"width": 390, "height": 844})
        parent.on("pageerror", lambda e: errors.append(str(e)))
        parent.request.post(f"{BASE}/api/login", data={"username": "tadmin", "password": PW})
        parent.goto(f"{BASE}/app/#/report/{USER}")
        parent.wait_for_selector("#report.active .r-table", timeout=15000)
        return parent

    def start_with(**more):
        """The player's saved progress before the page is opened."""
        prog = {**progress(), "words": {}, "resume": {}, "lessonStars": {}, "reports": {}, **more}
        assert page.request.put(f"{BASE}/api/progress/{USER}", data=prog).ok

    spoken = lambda: page.evaluate("window.__spoken")
    step_now = lambda: page.evaluate("document.querySelector('#play').dataset.step || ''")
    pause = page.wait_for_timeout

    def open_part(u, where="xplay/1/homework"):
        page.goto(f"{BASE}/app/#/")
        pause(400)
        page.reload()
        pause(700)
        page.goto(f"{BASE}/app/#/{where}/{u}")
        page.wait_for_function("document.querySelector('#play .stage') && document.querySelector('#play').dataset.step", timeout=20000)

    def close_part():
        page.locator("#play [data-exit]").click()
        pause(1200)

    def press():
        """Hold the red button and talk (the answer comes from window.__answers, or it is the right one)."""
        page.wait_for_selector("#play .speak-box:not(.asleep) .mic-btn", timeout=12000)
        bb = page.locator("#play .mic-btn").bounding_box()
        page.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2)
        page.mouse.down(); pause(450); page.mouse.up()
        pause(500)

    def says(step, *texts):
        page.evaluate("([r, t]) => { window.__answers[r] = t; }", [step["rid"], list(texts)])

    def tap(i):
        page.wait_for_selector("#play .stage:not(.asleep)", timeout=12000)
        page.locator(f'#play .item[data-id="{i}"]').first.click(force=True)
        pause(350)

    button = lambda name: page.locator("#play .actions").get_by_role("button", name=name, exact=True).click()

    def tiles():
        return page.evaluate("[...document.querySelectorAll('#play .m-pool .m-tile')].map((b) => b.dataset.w)")

    def piece(w):
        page.wait_for_selector("#play .make-box:not(.asleep)", timeout=12000)
        page.locator("#play .m-pool .m-tile").nth(tiles().index(w)).click()
        pause(180)

    def right(step):
        """Plays a step the plain right way."""
        t = step["type"]
        if t in ("teach", "mission", "story"):
            if not step.get("auto"):
                page.locator("#play .actions .btn-go").click(timeout=20000)
        elif t == "speak":
            press()
            if page.locator("#play .mic-again").count():  # no microphone: the page waits, and she goes on herself
                page.locator("#play .actions .btn-go").click()
        elif t == "tap":
            for a in step["answer"] if step.get("all") else [step["answer"]]:
                tap(a)
        elif t == "sentence":
            for w in step["answer"]:
                page.locator("#play .s-pool").get_by_role("button", name=w, exact=True).first.click()
            page.locator("#play .s-btns button", has_text="Check").click()
        elif t == "choose":
            button(str(step["answer"]))
        elif t == "make":
            for w in [x["text"] for x in step["parts"] if not x.get("given")] + ["."]:
                piece(w)
        elif t == "match":
            for k in range(len(step["pairs"])):
                tap(f"L{k}"); tap(f"R{k}")

    def play(special, stop=None):
        """Plays the open part. special: { question id, book line or page ("3:tap"): function } instead of the plain
        way; the lines Mithu says during such a step are returned under the same name. stop: end at this step."""
        said, prev = {}, None
        while True:
            page.wait_for_function("([p]) => document.querySelector('#play .overlay') || (document.querySelector('#play').dataset.step || p) !== p", arg=[prev or ""], timeout=30000)
            if page.locator("#play .overlay").count():
                return said
            prev = step_now()
            step = page.evaluate("window.__step")
            name = step.get("rid") or (step.get("book") or [step["type"]])[0]
            if prev in special or prev == stop:
                name = prev
            if name == stop:
                return said
            pause(200)
            (special.get(name) or right)(step)
            if name in special:
                page.wait_for_function("([p]) => document.querySelector('#play .overlay') || document.querySelector('#play').dataset.step !== p", arg=[prev], timeout=30000)
                said[name] = [t for s, t in page.evaluate("window.__byStep") if s == prev]

    # ------------------------------------------------------------------------------------------------
    if PART == "answers":
        start_with()

        def two_buttons(step):
            page.wait_for_selector("#play .actions .btn-go", timeout=20000)
            for b in (".replay", ".hindi-btn", ".replay"):
                page.locator(f"#play {b}").click()
                pause(200)
            right(step)

        def hindi_answer(step):
            chip = page.locator("#play .qw-chip")
            check(chip.count() == 1 and "कहाँ" in chip.inner_text(), "the question shows Where = कहाँ")
            says(step, "महल", "castle")
            press(); press()

        def built_wrong(step):
            piece("."); piece("in a huge castle"); piece("in a huge castle")
            pause(200)
            check(page.locator("#play .m-pool .m-tile.pulse").evaluate_all("(l) => l.map((b) => b.dataset.w)") == ["They"], "sentence: wrong twice, the right piece pulses")
            page.screenshot(path=f"{OUT}/built_wrong.png")
            right(step)

        def said_wrong(step):
            says(step, "banana", "")
            press(); press()

        def dont_know(step):
            says(step, "I don't know", "knight")
            press(); press()

        def three_wrong(step):
            tap("dog"); tap("cat"); tap("dog")
            check(page.locator('#play .item.pulse[data-id="lamb"]').count() == 1, "tap: wrong three times, the right picture pulses")
            tap("lamb")

        def silent(step):
            page.wait_for_selector("#play .pic-choice", timeout=15000)
            page.screenshot(path=f"{OUT}/silent.png")
            page.locator("#play .pic-choice", has_text="songs").click()

        def wrong_pair(step):
            tap("L0"); tap("R1")
            right(step)

        first = "Mia and her grandmother lived in a huge castle."
        lamb_name = "What was the name of Mia's little lamb?"
        open_part(MIA1)
        page.evaluate("([a, b]) => { window.__cutAt = { [a]: true, [b]: true }; }", [first, lamb_name])
        said = play({first: two_buttons, "mia-castle": hindi_answer, "make-they-lived-in-a-huge-castle": built_wrong, "echo-they-lived-in-a-huge-castle": said_wrong,
                     "mia-knight": dont_know, "make-the-lamb-s-name-was-knight": right, "mia-fleece": three_wrong, "mia-song": silent, "tense-mia-1": wrong_pair})
        all_said = spoken()
        order = ["EN" if t == first else "HI" if t.startswith("Huge मतलब") else t for t in said[first]]
        check(order[:3] == ["EN", "HI", "EN"] and len(order) == 6, f"the Hindi button cuts the English off: the Hindi, the English in full, and no second Hindi: {order}")
        check(order[3:] == ["EN", "HI", "EN"], f"after a page the speaker says the English, the Hindi button only the Hindi: {order[3:]}")
        s = said["mia-knight"]
        check(s[:3] == [lamb_name, "मिया के little lamb का नाम क्या था?", lamb_name], f"the Hindi button in the middle of a question: {s[:4]}")
        k = all_said.index("They had a little lamb and they called him Knight.")
        check(all_said[k + 1].startswith("Lamb मतलब मेमना") and all_said[k + 2].startswith("What was the name"), "a page: English, its Hindi, then her question; the English is not said again")
        long_hindi = [t for t in page.evaluate("window.__prompts") if len(re.findall("[\u0900-\u097f]", t)) > 45]
        check(not long_hindi, f"no long Hindi text in the bubble {long_hindi[:2]}")
        s = said["mia-castle"]
        check(any(t.startswith("Right! In English we say castle") for t in s) and "They lived in a huge castle." in s, f"a Hindi answer: he gives the English word, she says it, then the full answer: {s}")
        s = said["make-they-lived-in-a-huge-castle"]
        check(s[0] == "Now make the full answer!" and "The full stop comes at the end!" in s, "sentence: a full stop too early is not a mistake, he says where it goes")
        check(s.count("They lived in a huge castle.") == 2 and "महल में कौन रहता था?" in s, f"sentence: after a wrong piece the question in Hindi, after a second one the sentence, and at the end: {s}")
        check(all_said.count(CAPITAL) == 1 and CAPITAL in s, "capital letter and full stop: explained once, at the first sentence")
        asked = [t for t in said["make-the-lamb-s-name-was-knight"] if t.endswith("?") or t.startswith("Now the")]
        check(asked == ["Whose name was Knight?", "What was the lamb's name?", "Now the full stop!"], f"sentence: he asks for each piece: {asked}")
        s = said["echo-they-lived-in-a-huge-castle"]
        check(s[0] == "Now you say it!" and s[1] != "They lived in a huge castle." and s[-1] in ("Well done!", "Super!"), f"say it: he does not say it first; wrong and silent still end well: {s}")
        s = said["mia-knight"]
        check("That's okay!" in s and any("His name was Knight" in t for t in s) and "Super!" in s, f"I don't know: that's okay, he tells, she says it: {s}")
        s = said["mia-fleece"]
        check("Look! Who is white and soft?" in s and any("किसकी" in t for t in s) and any("Look! This one" in t for t in s), f"tap: English hint, then Hindi, then he shows it: {s}")
        s = said["mia-song"]
        check(any("सिखाती" in t for t in s) and any("Tap the right picture" in t for t in s), f"silence: the question again, in Hindi, then pictures: {s}")
        s = said["tense-mia-1"]
        check(s[0] == PAST_TENSE and s[1].startswith("Match each word") and all_said.count(PAST_TENSE) == 1, f"past tense is explained once, before the first game: {s[:3]}")
        pause(1500)
        w = progress()["words"]
        check(all(w.get(x, {}).get("told") for x in ("past tense", "capital letter", "lived", "called", "taught")), "explained things are remembered")
        check(w["fleece"].get("again") and not w.get("castle", {}).get("ok"), "three wrong taps and a Hindi answer: not known yet")
        run = progress()["reports"][LESSON][-1]
        check(any(x["label"].startswith("make: ") for x in run["log"]), "the sentences are in the report")
        print("  stars", page.locator("#play .stars .lit").count(), "| Hindi", run.get("hiShare"), "%")

    # ------------------------------------------------------------------------------------------------
    if PART == "words":
        start_with(words={"castle": {"ok": ["2026-12-20", "2026-12-21"]}})
        open_part(MIA1)
        play({}, stop="mia-castle")
        s = spoken()
        check("Mia and her grandmother lived in a huge castle." in s and not any("महल" in t for t in s), "castle is known: the page has no Hindi")
        close_part()

        start_with(words={"castle": {"ok": ["2026-12-20", "2026-12-21"]}, "lamb": {"ok": ["2026-12-21"]}, "guitar": {"ok": [], "again": "2026-12-21"}},
                   lessonStars={LESSON: {"hw-mia": 3, "hw-mia-b": 2}})
        open_part(MIA3)

        def shot(step):
            page.wait_for_selector("#play .stage:not(.asleep)")
            pause(500)
            page.screenshot(path=f"{OUT}/{step['rid']}.png")
            right(step)

        said = play({f"word-{x}": shot for x in ("guitar", "lamb", "gift", "birthday", "castle")}, stop='After spending hours in the garden, Grandma said, "I am tired now."')
        check(list(said)[:2] == ["word-guitar", "word-lamb"] and len(said) == 3 and "word-castle" not in said, f"words that come back: the one she got wrong first, then right once; a known one never: {list(said)}")
        close_part()
        prog = progress()
        at = prog["resume"].get(f"{LESSON}|hw-mia-2", {}).get("at")
        check(at == 1, f"closed on the first story page: saved without the extra questions: page {at}")
        check(prog["words"]["guitar"]["ok"] and len(prog["words"]["lamb"]["ok"]) == 2, "right answers count: lamb is known now")
        open_part(MIA3)
        pause(600)
        check(spoken()[0] == "Last time we stopped here. Let us go on!" and step_now() == "1:teach", f"opened again: goes on there, no extra questions: {step_now()} {spoken()[:2]}")
        close_part()

    # ------------------------------------------------------------------------------------------------
    if PART == "nomic":
        start_with(resume={f"{LESSON}|hw-mia-b": 5}, lessonStars={LESSON: {"hw-mia": 3}})
        open_part(MIA2)
        pause(600)
        s = spoken()
        check(s[0] == "Last time we stopped here. Let us go on!" and s[1].startswith("They sat together in the garden"), f"Swati's saved place: starts at the garden page: {s[:2]}")
        page.evaluate("window.__listenFake = undefined")  # from now on the real microphone, which this browser does not have

        def pictures(step):
            press()
            page.wait_for_selector("#play .pic-choice", timeout=10000)
            page.screenshot(path=f"{OUT}/no_mic.png")
            page.locator("#play .pic-choice", has_text="a gift").click()

        said = play({"mia-note": pictures})
        check("mia-note" in said, "no microphone: picture buttons for a question, and she gets to the end")
        pause(1200)
        prog = progress()
        check(not prog["resume"] and prog["lessonStars"][LESSON].get("hw-mia-b"), "finished: stars saved, the saved place is gone")
        check(not prog["words"].get("gift", {}).get("again"), "tapping pictures is not a mistake")

    # ------------------------------------------------------------------------------------------------
    if PART == "easier":
        before = ("hw-talk", "hw-silent-1", "hw-silent-2", "hw-describe", "hw-opposites", "hw-mia", "hw-mia-b", "hw-mia-2")
        start_with(lessonStars={LESSON: {x: 3 for x in before}})  # a child's account: a part opens after the one before it

        def wrong_word(step):
            says(step, "banana", step["answer"])
            press(); press()

        def wrong_tap(step):
            tap("cat"); right(step)

        def wrong_yes(step):
            page.wait_for_selector("#play .actions button:not([disabled])", timeout=12000)
            button("Yes"); pause(400); button("No")

        def at_once(step):
            page.wait_for_selector("#play .pic-choice", timeout=8000)
            page.screenshot(path=f"{OUT}/easier.png")
            page.locator("#play .pic-choice", has_text="guinea pig").click()

        open_part(MIA4)
        said = play({"mia-spaghetti": wrong_word, "mia-crumbs": wrong_tap, "mia-whistle": wrong_yes, "mia-guinea pig": at_once})
        check("mia-guinea pig" in said, "three wrong in a row: the next speaking question is picture buttons at once")
        pause(1200)
        parent = parents_report()
        check(parent.locator("#report").inner_text().count("Mia's Little Lamb 4") > 0, "the parent's report opens")
        parent.screenshot(path=f"{OUT}/report.png", full_page=True)

    # ------------------------------------------------------------------------------------------------
    if PART.startswith("closed-"):
        def phone_drops_it():
            """The page goes away without the back button, and is loaded again later."""
            page.reload()
            page.wait_for_function("document.querySelector('#play .stage') && document.querySelector('#play').dataset.step", timeout=20000)
            pause(300)

        def goes_on(name, lesson, unit, at, questions, stars, wrong):
            """Just loaded again: is she on the right page, and is the whole lesson kept when she finishes it?"""
            check(step_now().startswith(f"{at}:") and spoken()[:1] == [RECAP], f"{name}: it goes on at page {at + 1} ({step_now()}, {spoken()[:1]})")
            play({})
            pause(1200)
            prog = progress()
            check(prog["lessonStars"][lesson].get(unit) == stars, f"{name}: the mistake before the break counts, {stars} stars ({prog['lessonStars'][lesson].get(unit)})")
            check(not prog["resume"], f"{name}: finished, so no saved place is left")
            if questions:
                runs = prog["reports"].get(lesson, [])
                asked = [x["label"] for x in runs[-1]["log"]] if runs else []
                check(len(runs) == 1 and not runs[0].get("quit") and len(asked) == questions and len(set(asked)) == questions,
                      f"{name}: one session in the report, with every question once ({len(runs)}, {len(asked)} of {questions})")
                check([x["label"] for x in runs[-1]["log"] if not x["ok"]] == [wrong] if runs else False, f"{name}: the first answer is the one that is kept")

        def wrong_first(other):
            def do(step):
                tap(other); right(step)
            return do

    # She was on the question after "Mia stopped playing the guitar.": it goes on at that sentence.
    if PART == "closed-story":
        start_with(lessonStars={LESSON: {x: 3 for x in ("hw-talk", "hw-silent-1", "hw-silent-2", "hw-describe", "hw-opposites", "hw-mia", "hw-mia-b")}}, review={})
        open_part(MIA3)
        play({"mia-want": wrong_first("bed")}, stop="mia-stop")
        phone_drops_it()
        goes_on("story", LESSON, "hw-mia-2", 8, 11, 2, "What did Grandma want? Tap it!")  # three of them: words that come back

    # The warm-up before a Reading Ladder day is not part of the lesson, but its answers count.
    if PART == "closed-ladder":
        start_with(lessonStars={LADDER: {"bd-1": 3, "bd-2": 3}}, review={})
        open_part(2, "xplay/1/reading-ladder")
        play({"bd-start-doll": wrong_first("Lb")}, stop="bd-end-tub")
        phone_drops_it()
        check(progress()["resume"].get(f"{LADDER}|bd-3", {}).get("at") == 5, "ladder: the server knows the place too")
        goes_on("ladder", LADDER, "bd-3", 5, 11, 2, "doll starts with d")
        check([r["rid"] for r in progress()["review"].get(LADDER, [])] == ["bd-start-doll"], "ladder: the word she got wrong comes back another day")

    # A maths part has no report, but stars.
    if PART == "closed-maths":
        stars = {MATHS: {x: 3 for x in ("inside-outside", "on-under", "above-below", "near-far")}}
        start_with(lessonStars=stars, review={})
        open_part(4, "play/0/0/0")
        play({"1:tap": wrong_first("cream")}, stop="3:tap")
        page.evaluate("Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
        pause(800)
        kept = progress()["resume"].get(f"{MATHS}|top-bottom", {})
        check(kept.get("at") == 3, "maths: she puts the phone away, and the server knows her place at once")
        phone_drops_it()
        goes_on("maths", MATHS, "top-bottom", 3, None, 2, None)
        start_with(lessonStars=stars, resume={f"{MATHS}|top-bottom": {**kept, "of": 9}})
        open_part(4, "play/0/0/0")
        check(step_now().startswith("0:") and spoken()[:1] != [RECAP], f"maths: the lesson has changed since, so it begins again ({step_now()})")

    # The level check skips a level after two misses and ends after two such levels, also when she left in between.
    if PART == "closed-levels":
        def missed(step):
            if step["type"] == "choose":
                button(next(o for o in step["options"] if o != step["answer"]))
                button(step["answer"])
                return
            word = lambda w: page.locator("#play .s-pool").get_by_role("button", name=w, exact=True).first.click()
            looks = page.locator("#play .s-btns button", has_text="Check")
            word(step["answer"][0]); looks.click()   # the other words are missing
            for w in step["answer"][1:]:
                word(w)
            looks.click()

        start_with(review={})
        open_part(0, "xplay/1/sentence-check")
        play({"1:sentence": missed, "2:sentence": missed}, stop="4:choose")
        phone_drops_it()
        check(step_now() == "4:choose" and spoken()[:1] == [RECAP], f"levels: it goes on at page 5 ({step_now()})")
        parent = parents_report()
        parent.screenshot(path=f"{OUT}/unfinished.png", full_page=True)
        check("Too hard for now" in parent.locator("#report").inner_text(), "levels: the parent's report shows the unfinished check")
        play({"4:choose": missed, "5:choose": missed})
        pause(1200)
        runs = progress()["reports"].get(LEVELS, [])
        check(len(runs) == 1 and runs[0]["tooHard"] == [1, 2] and len(runs[0]["log"]) == 4 and not runs[0].get("quit"),
              f"levels: two levels were too hard, so it ended: {[(r['tooHard'], len(r['log'])) for r in runs]}")

    browser.close()

print("page errors:", errors or "none")
print(f"{PART}:", f"{len(problems)} PROBLEMS, {len(errors)} page errors" if problems or errors else "all right")
