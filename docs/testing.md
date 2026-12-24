# Tests and checkers

The tools are in `tools/`. They use Playwright with Microsoft Edge (`pip install playwright`), plus node.

## Servers to test against

- **The PC preview** (`docs/server-deploy.md`) on http://localhost:8000. It uses the project's own `data/`.
- **A throwaway test server,** for robot runs that change progress.
  1. Copy the server files (`*.py`, `app/`) into a scratch folder that has its own `data/`.
  2. Create a test admin there with `python auth.py create-admin`.
  3. Start it with `LEARN_PORT=8013 LEARN_HOST=127.0.0.1 LEARN_NO_BROWSER=1 LEARN_HTTPS_PORT=0 python serve.py`.

  After code changes, copy the files again and restart it. The robot logs in with `LOGIN=user:password` (test accounts only, never a real one).

## The checks

| tool | what it does |
|---|---|
| `node tools/story_check.mjs app/lessons/english-homework.js [lines.txt]` | Story parts: bites join to the exact book text, every ladder question has its help, duplicate question ids, Hindi share per part. Writes all lines with the second argument. |
| `node tools/voice_lines.mjs . lines.txt` | Every line the story and homework parts can say, plus chapter-screen lines and the engine's fixed lines, ready to queue (`voice.md`). |
| `BASE=… LOGIN=… SETTLE=900 python tools/test_play.py <outdir> 390x844 x:1:homework` | **The robot.** It plays every part of a lesson and screenshots each page. The first answer is wrong on purpose. It reports stars, emojis on screen and page errors. Run it at phone size (390x844) and laptop size (1280x800), and look at the screenshots. |
| `BASE=… LOGIN=… python tools/what_if_paths.py <outdir>` | Walks the teaching method's what-if paths in Mia part 1: Hindi answer, "I don't know", wrong ×3, silence, no microphone, the हिंदी button, word fading after a reload, resume, easier after 3 wrong. It prints `PROBLEMS: none` when all is well. |
| `BASE=… LOGIN=… python tools/save_retry.py` | Progress saving: failed saves are retried, unsent progress is sent at the next start, an old device copy never overwrites newer progress. |

Hooks the engine has for tests:
- `window.__fast`: fast timings, no diary.
- `window.__listenFake`: a made-up answer instead of the microphone.
- `window.__step`: the current step.
- `#play[data-step]`.

**The mic button sleeps while Mithu talks.** A robot must wait for `.speak-box:not(.asleep)` before pressing it.
