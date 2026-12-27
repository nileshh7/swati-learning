# Tests and checkers

The tools are in `tools/`. They use Playwright with Microsoft Edge (`pip install playwright`), plus node.

## Servers to test against

- **The PC preview** (`docs/server-deploy.md`) on http://localhost:8000. It uses the project's own `data/`.
- **A throwaway test server,** for robot runs that change progress.
  1. Copy the server files (`*.py`, `app/`) into a scratch folder that has its own `data/`.
  2. Create a test admin there with `python auth.py create-admin`.
  3. Start it with `LEARN_PORT=8013 LEARN_HOST=127.0.0.1 LEARN_NO_BROWSER=1 LEARN_HTTPS_PORT=0 python serve.py`.

  After code changes, copy the files again and restart it. The robot logs in with `LOGIN=user:password` (test accounts only, never a real one).

  **Which test account:** an admin one, because nothing is locked for it. Only the what-if parts `easier` and `closed-levels` need a child one: the parent's report shows only children. With the wrong kind the test waits and stops with a timeout, though the game is fine.

  **Also needed (learned on 27 Dec):**
  - `easier` and `closed-levels` open the parent's report as **`tadmin`**: make that admin too, with the same password.
  - `test_path.py first` needs a child who has not begun the path: `PROGRESS` without `path` in it, or none.
  - At most 4 or 5 robots at a time, each with its own `LOGIN` and only 1 or 2 long parts (`START`, `COUNT`). `ERR_NO_BUFFER_SPACE` or `Target crashed` means the PC had too much to do: run that part again alone.
  - `closed-ladder` can say "every question once (1, 11 of 11)" when the random warm-up has the same label as a question of the lesson ("find every b"). Look at the `rid`s: if they are all different, the game is fine. Run it again.

## The checks

| tool | what it does |
|---|---|
| `node tools/story_check.mjs` | Story parts: the pages say the book's words in order (the text is in `BOOK` in that file), her turn after every page, no listening page over 16 s, words explained once, every word asked in a question, help for each question, Yes and No balanced, lines too long to record. Then a table with one row for each part. `node tools/story_check.mjs pages` shows every page with its seconds. |
| `node tools/path_check.mjs` | Her path: every stop and every game of it exists once, every question can be answered and can come back, how many minutes each stop takes for a child who is right at once, and a few made-up children who play the whole path (all right, much wrong, closing games, missing days). It must say "nothing to fix". |
| `BASE=… LOGIN=… python tools/test_path.py <folder> first` | The path on the screen, about 20 s for each part: `first` (the first day), `hard` (a game that is too hard, closed twice), `treasure`, `devices` (two phones), `parent` (the report; `CHILD=` names the child). Each needs its own test child, `parent` an admin. `PROGRESS=file.json` begins with a copy of a real child's progress, `SIZE=360x640` sets the screen. |
| `BASE=… LOGIN=… python tools/real_time.py d1 0` | **One game of a stop in real time, with Mithu's real recordings** (`d1 0`: the first game of stop d1), like a child who listens, thinks for 2 s and is right. All other robots run fast and without sound. It tells how long the game takes, the longest time of only listening, and each line that had no recording or came late. An admin test player. Copy `app/voice` into the test server's `app/` first, and run the games of a stop side by side. |
| `BASE=… LOGIN=… python tools/test_pages.py <outdir> 411x729 match` | **Every page of one type in all lessons**, one after another, with a screenshot of each: after a change in how such a page looks. It reports what is cut off or too big for its card, and page errors. About a minute. |
| `node tools/voice_lines.mjs lines.txt [index.json]` | Every line Mithu can say in **all** lessons, with the questions and words that come back, her path, the help after a wrong answer, the chapter screens and the engine's own lines (`stepLines` in `engine.js`). With a server's `app/voice/index.json`: only the lines without a recording there, ready to queue (`voice.md`). (`tools/browser_stub.mjs` lets node load the game's code.) |
| `python tools/voice_check.py lines.txt [--redo]` | What the recordings really say: finds lines said twice or wrongly, and records them again with `--redo` (`voice.md`). |
| `BASE=… LOGIN=… SETTLE=900 python tools/test_play.py <outdir> 390x844 x:1:homework` | **The robot.** It plays every part of a lesson (`START=5 COUNT=2` plays only 2 parts from the 6th on, so several short runs can go side by side) and screenshots each page. The first answer is wrong on purpose. `WRONG=1`: every tap and choose question gets a wrong answer first, with a screenshot of Mithu's help. `CHOICE=1`: which picture it takes where she may choose (0, 1 or 2). It reports stars, why it stopped if it did (`stopped.png`), emojis on screen, **anything cut off** (a button or words outside the window or wider than their card), pictures that never come, and page errors. Run it at 360x640 (a small phone with the browser's bar), 390x844 and 1366x650 (a laptop's browser window), and look at the screenshots. |
| `BASE=… LOGIN=… python tools/what_if_paths.py <outdir> answers` | Plays like a real child. Its parts do not depend on each other, so run them at the same time (up to four), each with its own LOGIN: `answers` (Hindi answer, a sentence built wrong, "I don't know", wrong ×3, silence, the हिंदी button and the speaker), `words` (known words lose their Hindi, words come back, closed on the first page), `nomic` (a part from a saved place, without a microphone), `easier` (3 wrong in a row), and `closed-story`, `closed-ladder`, `closed-maths`, `closed-levels` (the app is closed in the middle of a lesson: it goes on at that page, and nothing she answered is lost). Each ends with `all right` when all is well. |
| `BASE=… LOGIN=… python tools/start_and_save.py` | A weak line, about a minute: each file missing once or for good, no internet, saves that fail, an app that is closed, two devices. The game starts by itself with all her stars, or says what is wrong; nothing she earned gets lost. Run it after any change to `app/index.html`, the start or the saving in `app/app.js`, or `accounts.py`. |

**What the robot cannot see: a wrong answer in the lesson file.** It plays the answer that is written there. Check every answer of a new lesson against the worksheet yourself, and read the list of new voice lines once from top to bottom.

Hooks the engine has for tests:
- `window.__fast`: fast timings, no diary. With `window.__spoken = []` too, every line Mithu says is added to it (his bubble shows other, shorter words while he speaks Hindi).
- `window.__listenFake`: a made-up answer instead of the microphone.
- `window.__step`: the current step.
- `#play[data-step]`.

**The mic button sleeps while Mithu talks.** A robot must wait for `.speak-box:not(.asleep)` before pressing it.
