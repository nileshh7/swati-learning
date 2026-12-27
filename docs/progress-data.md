# Progress, word memory and the report

- **Live server:** one file per player, `/srv/learn/data/progress/<user>.json`. Players: swati, nilesh (admin), test, guest. The PC preview keeps its own in `data/progress/`.
- **Shared?** The live site and the PC preview do **not** share data.
- **Not in git:** all of `data/`.

## Fields

The server keeps only these (`accounts.put_progress`):

| key | what |
|---|---|
| `lessonStars` | `{ "<subject>\|<lesson>": { unitId: stars } }`. A unit with stars counts as done and unlocks the next one. |
| `reports` | each played session per lesson: unit, `start`, `date` (the last answer), answers (`log`), `quit: true` while it is not finished, `hiShare` (Mithu's Hindi %), `hiPress` (हिंदी button presses), told story parts. In an answer `skill` is its row in the report. A built sentence (`skill: 'sentence'`) keeps the question and the wrong piece in `first`, for example `Where? a gift`. |
| `words` | word memory: `{ word: { ok: [days right in English], told: day it was explained, again: day } }`. Known = 2 days in `ok`. (`tip`: the day of its explanation in the old wording, before 25 Dec.) A word **comes back** in a new part's first questions when it has `again`, or only one day in `ok` (`memory.due` in `app/app.js`, `warmUp` in the lesson). |
| `resume` | the lessons left half-way: `{ "<lesson>\|<unitId>": { at, of, start, log, free, talkMs, hiPress } }`. `at` = the page to go on from, `of` = how many pages the lesson had, `log` = her answers until then. The warm-up questions are not pages of the lesson. (Until 25 Dec only the page number, and only for stories.) `leftAt` in `app/app.js`, `keptAt` in `app/engine.js`. |
| `path` | where she is on her path: `done` (each finished stop and its day), `again` (games that were too hard and at which stop they come back), `prizes` (her stickers), `wrote` (stories she copied into her notebook), and a few counters. All fields are explained at the top of `app/path.js`, the rules in `path.md`. |
| `stories` | the stories she made (My book), the newest 12: `{ id, at, title, parts, picks }`. `picks` = what she chose. |
| `review` | her practice list: `{ "<subject>\|<lesson>": [{ rid, label, skill, day }] }`, the questions she got wrong and has not got right since. They come back at the start of a stop. On the first start of the path (27 Dec) it was filled once from her saved sessions. |
| `finished` | older lessons' finished chapters |
| `saves` | **set by the server**: how many times this file was saved (since 24 Dec). The app sends back the number its copy was built on. |

## How saving works (`app/app.js`, `accounts.py`)

1. Every change is written to the device first (`localStorage progress:<user>`), and the progress is marked **unsent**.
   **Her page and her answers are kept this way after every page**, because a locked phone or a closed app never says goodbye. They go to the server with the next save, when she puts the phone away (`visibilitychange`), or at the next start.
2. 0.4 s later the whole progress is sent (`PUT /api/progress/<user>`), with `saves`: the server's count this copy was built on. One send at a time.
3. **If that fails,** it is sent again after 5 s, then 10 s, 20 s and so on, at most every minute, until it gets through. The diary logs `save-failed` once, with `status`, and later `save-ok-again`.
4. **If she played on another device since** (`saves` is not the server's count), the server **joins** the two copies (`_join`): the most stars of each part, every played session (one that is in both: the later state), and for each word the entry with the latest day, every finished stop and sticker of her path, and all her stories. It sends the joined progress back, the app goes on with that, and the diary logs `save-joined`. An old or empty copy can never take stars away.
5. **When the app opens,** it takes the server's progress, or the copy on the device when that is still unsent, and sends it. Only when another device saved since does it wait until the two are joined.
6. **The game never starts without her progress.** If it does not arrive, the page tries again by itself, and then says "The game did not come" (`noGame` in `app/index.html`).
7. **A page left open** (the phone's browser keeps it for days) asks for the server's count when she comes back to it or to the map. If another device saved since, it loads itself again.
8. **A way back:** before the first save of a day the server copies the file to `data/progress/old/<user>.<day>.json`. The last 14 playing days are kept.

Why:
- On 24 Dec nginx refused 13 of Swati's saves in a row, and only the last one got through. Before that fix, a failed save was never tried again.
- Until 25 Dec her page was kept only when she pressed the back button, and only in stories. In 9 of Swati's 40 starts (20–24 Dec) the app was just closed: she played pages 1–11 of Day 2 twice, and began Day 7 seven times.
- On 25 Dec a test showed that one missing answer at the start was enough to lose everything: the game began with no stars, and the next save wrote that over the file on the server.

## Showing her real stars on the PC preview

The PC has its own copy of every player, so after a few days Swati's looks old there. On 25 Dec it had 20 stars instead of 58, and the parent thought everything was wiped out. **Before the parent tries the preview as Swati, bring her live progress over.** From the project folder, in Git Bash:
```sh
K=~/.ssh/krushiflow_studio_setup_ed25519; H=root@187.127.163.210
ssh -i $K -o IdentitiesOnly=yes $H 'cat /srv/learn/data/progress/swati.json' | PYTHONUTF8=1 python -c "
import sys, json, accounts
live = json.load(sys.stdin); live.pop('saves', 0)
print('save number', accounts.put_progress('swati', live)[0])"
```
It only reads on the live server. On the PC the two copies are joined, and the PC's old file is kept in `data/progress/old/`. A page that is open on the phone shows the new stars when she goes to the map.

## Taking stars from the PC preview to the live site

**First the new version, then her stars.** The server keeps only the fields it knows (`put_progress`). When the PC's version has a new field (on 27 Dec: `path` and `stories`), a live site that still has the old version drops it without a word.

What is played on the preview stays on the PC. **Only when the parent asks,** and when nobody is playing on either one (the last lines of both diaries). From the project folder, in Git Bash:
```sh
K=~/.ssh/krushiflow_studio_setup_ed25519; H=root@187.127.163.210
ssh -i $K -o IdentitiesOnly=yes $H 'cp -a /srv/learn/data/progress/swati.json /root/swati-before-$(date +%Y%m%d-%H%M).json'
ssh -i $K -o IdentitiesOnly=yes $H 'cd /srv/learn && runuser -u learn -- .venv/bin/python -c "
import sys, json, accounts
here = json.load(sys.stdin); here.pop(\"saves\", 0)
print(\"save number\", accounts.put_progress(\"swati\", here)[0])"' < data/progress/swati.json
```
- The two copies are joined: the most stars of each part, and every session and word. Her half-way places and practice list come from the PC, so first bring the live copy to the PC (above) if she has played on the live site since.
- Her voice clips stay on the PC: the live report cannot play those of the sessions that were played here.
- First done on 27 Dec: Mia 2, 3 and 4, from 79 to 87 stars. Again that evening, after the path went live: Stop 1, her story and Champion day, from 87 to 94 stars.
- The live file can have a few more sessions than the PC's afterwards (34 and 32 on 27 Dec): sessions that were only on the live site are kept.

## Changing a child's file by hand

Only when the parent asks:
1. **Check she isn't playing:** no diary entries for her in the last 30 minutes.
2. **Back it up:** `cp swati.json swati.json.bak-<date>`. (An earlier day is in `data/progress/old/`.)
3. **Edit it with a small Python script, and add 1 to `saves`.** Then a page that is still open somewhere joins your change instead of writing over it. Keep `chown learn:learn`.
4. **Tell the parent what changed.**

Example, 24 Dec: 6 words were wrongly marked known from picture taps after the server lost her voice. Their `ok` day was removed and the tips were kept.
