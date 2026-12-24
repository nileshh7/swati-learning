# Progress, word memory and the report

- **Live server:** one file per player, `/srv/learn/data/progress/<user>.json`. Players: swati, nilesh (admin), test, guest. The PC preview keeps its own in `data/progress/`.
- **Shared?** The live site and the PC preview do **not** share data.
- **Not in git:** all of `data/`.

## Fields

The server keeps only these (`accounts.put_progress`):

| key | what |
|---|---|
| `lessonStars` | `{ "<subject>\|<lesson>": { unitId: stars } }`. A unit with stars counts as done and unlocks the next one. |
| `reports` | each played session per lesson: unit, date, answers (`log`), `hiShare` (Mithu's Hindi %), `hiPress` (हिंदी button presses), told story parts |
| `words` | word memory: `{ word: { ok: [days right in English], tip: first day, again: day } }`. Known = 2 days in `ok`. |
| `resume` | `{ "<lesson>\|<unitId>": stepIndex }`, where a left part starts again |
| `finished`, `review` | older lessons' finished chapters and review lists |
| `saves` | **set by the server**: how many times this file was saved (since 24 Dec) |

## How saving works (`app/app.js`)

1. Every change is written to the device first (`localStorage progress:<user>`), and the progress is marked **unsent**.
2. 0.4 s later the whole progress is sent (`PUT /api/progress/<user>`).
3. **If that fails,** it is sent again after 5 s, then 10 s, 20 s and so on, at most every minute, until it gets through. The diary logs `save-failed` once, with `status`, and later `save-ok-again`.
4. **When the app opens,** the server's copy is used. *Except* when this device still has an unsent copy built on the same server save (`saves` unchanged). Then the device's copy wins and is sent.
5. **If another device saved in between,** the device copy is dropped, so an old phone never overwrites newer progress, and the diary logs `save-unsent-dropped`.

Why: on 24 Dec nginx refused 13 of Swati's saves in a row, and only the last one got through. Before this fix, a failed save was never retried, and the server's older copy won at the next start.

## Changing a child's file by hand

Only when the parent asks:
1. **Check she isn't playing:** no diary entries for her in the last 30 minutes.
2. **Back it up:** `cp swati.json swati.json.bak-<date>`.
3. **Edit it with a small Python script.** Keep `chown learn:learn`.
4. **Tell the parent what changed.**

Example, 24 Dec: 6 words were wrongly marked known from picture taps after the server lost her voice. Their `ok` day was removed and the tips were kept.
