# Her path: one place for every subject

The parent's words on 27 Dec 2026: "yes i want to do that as per new plan, 1 stop solution". The plan they approved, with all its what-if charts, is `PLAN_linear_path.html` (project root, gitignored).

**One stop is one day, about 10 minutes.** The app opens on the path, and there is one big button: Play. She never has to look for a game or a subject. The map with all the games is behind the small button **All games**.

Code: `app/lessons/path.js` (the stops: what she plays), `app/path.js` (the rules, no screens), `app/app.js` (home, treasure, My book, the report's "Her path").

## What is in a stop

1. **Warm-up:** up to 3 questions she once got wrong, from every subject, the oldest first. No old mistakes: a few quick ones about b and d. It costs no star.
2. **English**, the longest part.
3. **Hindi or EVS.** While there is Hindi homework, Hindi comes every day and EVS is a short extra on two days.
4. **Maths last.** She is quick at it, so she stops with a smile.
5. "Well done! You finished your stop!" **One more stop** is there for her, as often as she asks. There is no wall after two stops (the parent, 2 Jan 2027: she had done two, and the treasure she had worked for stayed shut).

**After five stops or so (the parent says where), a treasure stop**, open at once on the day she gets to it: a mix of the week (at most 5 of her mistakes, then quick questions of every subject), two sentences of her own for her notebook, and a box with a sticker.

**One hard thing a day, between easy ones** (the parent, 31 Dec: do not exhaust her). Speaking grows in small steps: `teaching-method.md`, "Speaking in small steps".

## The rules (`app/path.js`)

| what happens | what the path does |
|---|---|
| She closes a game half-way | It goes on at the same page, also tomorrow. |
| A game was too hard: less than 6 in 10 of its own questions right at once | The path goes on. The game **comes back two stops later**, first of all, while she is fresh. At most two times (`BACK` in `lessons/path.js`: her long story once, "Say it with Mithu" never, it goes on with new pictures). If it is still too hard then, the report tells the parent: "please play these together with her". |
| She closes the same game twice after a real try | The path goes on without it, and it comes back later in the same way. |
| She answers a question wrong | It goes on her practice list (`review`) and comes back in a warm-up or in the mix until she gets it right. |
| She knows something already | A quick check instead of a whole chapter (`mt-check`: 7 questions about numbers up to 20). Each question she misses brings its own game of the book chapter (`leads`). |
| She plays the same game twice on one day | Mithu says "Well done! Let us rest." (31 Dec: 1 star, at once again, 1 star again.) |
| She misses some days | Nothing is lost. The stop waits, and there is no message about missed days. |
| She has played a game of a stop before, in All games | It counts. A stop whose games all have stars is finished by itself. |
| New homework comes from school | It goes **first**: mixed into the next stops after the one she is about to play, and the games that were there move back (the parent, 30 Dec). Nothing she has finished changes. |
| After the last stop | "New stops are coming soon!", and all games stay open for more stars. |

- **A game stands in one stop only.** With stars it counts as played.
- **The parent's login (admin) opens every stop.** A child gets one after the other.
- **Her stars, words and old games stay as they were.** The path only adds `path` and `stories` to her progress (`progress-data.md`).
- **My book:** the stories she has made, her stickers, and what she still has to write in her notebook (`task` of a stop). She taps "I wrote it" when it is done.

## How to make the next week

1. **Look at her first:** the report ("Her path": which games were too hard, how long each took), the diary (`logs.md`), `SWATI_NOTES.md`, and what is new in `homeworks/`.
2. **Ask the parent** what school teaches now in each subject. A photo of the notebook in `homeworks/` is enough.
3. **Make the games.** Homework first (`making-stories.md`). One game is 2–4 minutes for Hindi, EVS and Maths, and 4–5 minutes for English.
   - **Every question needs a `rid`** (a name of its own that never changes) **and a `skill`.** Without them a mistake cannot come back.
   - A question that makes no sense outside its game gets `alone: false`.
   - Wrong answers must be mistakes she could really make: b for d, the number next to the gap, a word with the same first letter.
4. **Add the stops** to `STOPS` in `app/lessons/path.js`, always behind the stops she has finished. The parent's rule (29 Dec): what she has finished never changes, also not the lessons in it. A fix is a new lesson ahead. A new stop gets a new id (`d6`, …) that never changes. After five of them a treasure stop with three new stickers in `STICKERS`.
5. **Check:** `node tools/path_check.mjs`. It must say "nothing to fix", and it shows the minutes of each stop (6 to 10 are good; the warm-up adds one).
6. **Test, record, show on localhost** as always (`testing.md`, `voice.md`).

## Week 1 (made 27 Dec 2026, live since that evening)

| stop | games | why |
|---|---|---|
| 1 | My own story · ऐ की मात्रा · Quick number check | Q5 of her English worksheet; Hindi Revision 6 |
| 2 | Champion day of the ladder · ओ · Clean air, dirty air · Plus or minus | she wrote 49 − 1 = 50, and mixed up burning garbage and walking |
| 3 (`d2b`, added 28 Dec) | Picture sentences · Letter or telephone · The swap trick | the bare question words stopped her: how a sentence is put together, before her story comes back; 34 + 25 = 25 + __ |
| 4 (`d2c`, added 30 Dec) | I read it myself · औ · Both sides equal | she said True to 4 of 5 false sentences; 3 + 2 = 2 + ? → 5 |
| 5 (`d3`) | Read and find (added 30 Dec) · Write and tell my story | a small test: does she understand what she reads alone?; her story goes on the worksheet; My own story comes back here |
| 6 (`d4`) | EVS: Animals · **Say it with Mithu** · अं | the EVS worksheet of 30 Dec; her first own sentences, 3 words (31 Dec) |
| 7 (`d4b`) | EVS: Weather · **Say it with Mithu 2** · अः | |
| treasure (`t1`) | the mix · two sentences of her own | after stop 7 (the parent, 30 Dec); the stops after it keep their numbers |
| 8 (`d5`) | EVS: Missing letters · Read and find 2 · गिनती १६–२० | EVS and Hindi worksheets are both done here; the reading test again, with new sentences |
| 9 (`d6`) | **Say it with Mithu 3** · Longer picture sentences · Ten ones make a ten | the start of carrying; My own story no longer comes back here (4 times is enough) |
| 10 (`d7`) | Little words · **Say it with Mithu 4** · I read it myself 2 | |

Not in week 1, for later: My second story (`hw-my-story-3`, only when small sentences of her own are easy), The Lost Puppy 1–4 (a story to listen to, in All games), carrying in bigger sums (27 + 5), the ladder from Day 14 on, and the मात्रा she got wrong in the November worksheet (आ, उ, ऊ: साबुन, चूहा, सुराही).
