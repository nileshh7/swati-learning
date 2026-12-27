# Making a story or homework lesson

Examples to copy: `miaUnits` (Mia's Little Lamb 1–4) and `puppyUnits` (The Lost Puppy 1–4), both in `app/lessons/english-homework.js`. How the teaching works, and why, is in `teaching-method.md`.

## 1. Find the real text

- The parent drops school worksheets in `homeworks/` (gitignored, never deployed). Each worksheet question becomes a short lesson with speaking in it.
- **Use the book's text word for word.** When a worksheet asks about a story, find it in her textbook (`ebooks/`, PC only).
  - Mia's Little Lamb is from *Ride to Read 1B*, chapter 7.
  - If the story isn't in her books, say so and use a real story the parent picks. The Lost Puppy (Mona and Max) is one the parent found online.
  - Never make up a story.
- Never put PDFs or ebook pages in the game.
- **Put the text into `BOOK` in `tools/story_check.mjs`**, sentence by sentence for each part. The checker then compares every page with it.

## 2. Cut it into parts

- **A part:** 2–6 book sentences, 13–20 steps, 4–5 minutes.
- **Unit ids:** keep an old unit's id for part 1 (stars and unlocking stay right), then add new ids (`hw-story`, `hw-story-2`, …).
- **Order:** parts unlock one after another for a child; the admin opens everything.
- **Start with the worksheet's answers.** Write down each full sentence the school wants. She must build it herself (`build(…, { answer: true })`) in the part that has it.

A part looks like this:

```js
{
  id: 'hw-mia', icon: '#castle', title: "Mia's Little Lamb 1", learn: ['castle', 'lamb'],
  steps: [
    preview('#girl-lamb', "This story is …", 'one short Hindi line'),
    listen('Mia and her grandmother lived in a huge castle.', ['#grandma-songs', ['castle', '#castle']], { hi, words, cards }),
    askQ({ … }),                      // her turn
    build('#castle', [ … ], { answer: true }),
    sayIt('They lived in a huge castle.', '#castle'),
    …                                 // the same for the next sentences
    tenseGame('mia-1', ['lived', 'called', 'taught']),
    nextPart('#lamb', "Mia's Little Lamb 2"),
  ],
}
```

`learn` lists the words of the part that come back later. Each needs a row in `WORDS` (picture, Hindi) and must be asked by a ladder question in the part.

## 3. The helpers

**`listen(english, pictures, { hi, words, cards, tip, first, bg })`**, a listening page. **At most about 16 seconds.**
- **english:** a book sentence, word for word, or a list of two short ones. Don't cut a sentence so small that its meaning is lost. A long one takes two pages: the second says the rest, or the whole sentence when that is short enough.
- **pictures:** `'#name'`, or a list where `['cue words', '#name']` shows the picture when the voice reaches those words. 3–4 in a sentence are fine.
- **`hi`:** short Hindi, under about 130 letters. New words first (`Huge मतलब बहुत बड़ा`, only on the first page that has them), then a question with its answer in English: `Mona ने किसको बताया? Her mom, अपनी मम्मी को।` Keep easy English words in Latin letters.
- **`words`:** the page's key words. They must be the `words` of a question in the same part, or the Hindi would never stop.
- **`cards`:** at most 2: `[english, hindi]`, or `[english, hindi, 'other words in the sentence']`.
- **`tip`:** one past verb from the `PAST` table, for example `'said'`. Mithu explains it only the first time she ever meets it.
- **`first: false`** on the second page of a sentence, so a part she left starts again at the first.

**Her turn**, after every listening page:
- **`askQ({...})`**, a speaking question with the whole ladder. It needs:
  - `q`, `hi` (the Hindi question), `answer` (the full English answer);
  - `keys` (English words that count). **English words written in Hindi letters go in `keys`**: पार्क, मम्मी, पपी, ब्रेड;
  - `hiKeys` (real Hindi answers): महल, घर, पानी;
  - `recast` and `recastWord`, `tellAnswer`, `enHint` and `hiHint`;
  - `tapBackup` (2 pictures, the right one first), `words`.
- **`tapQ(pick(id, question, [[id, '#picture', 'words'], …], answer, after), { hint, hi, words })`**, tap the picture. 2 or 3 pictures, each with its word under it. Leave out pictures that could also be right.
- **`tapQ(yesNo(id, question, 'Yes' or 'No', after, picture), { hint, hi, words })`**. `after` says what really happened. **Keep Yes and No equal** over all the parts.
- Mix them. About one speaking question for two sentences keeps the story moving.

**`build(picture, [[question, words, '#picture', 'small Hindi'], …], { answer })`**, make the sentence piece by piece.
- Questions: `who`, `did`, `what`, `where`, `whom` (किसको), `helped` (किसकी), `how`, `name` (whose name). `''` means these words are already in place.
- 3 or 4 pieces, short ones. Long pieces fill a small phone.
- `{ answer: true }` when it is the answer to the question she has just answered. Otherwise Mithu says the sentence first.

**The rest**
- **`sayIt(sentence, picture)`** right after its `build`, or `sayIt(words, picture, 'Mia')` for "Say it like Mia!".
- **`tenseGame(id, [three past verbs])`** at the end of a part, **`wordGame(id, ['word', '#picture'], …)`** for reading, **`nowOrPast(id, present sentence, past sentence)`** once.
- **`tell(part, say, picture, starter, hint, sayHi)`** for a worksheet that asks for a story: after the beginning, the middle and the end. It counts with one of the story's words; the second try always counts.
- **`type: 'story'`**, the last page with her own story to copy into the notebook. Copy the one in The Lost Puppy 4.

### Wording rules for the voice (Gemini)

- **Never `Say: castle!`:** the voice takes it as an order and records only "castle!". Write **`Can you say castle?`**. `Listen again: …` goes wrong the same way.
- **One language per line.** English and Hindi lines stay separate.
- **No `…` and no emojis** in spoken lines.
- **Hindi:** simple everyday Hindi a 6-year-old in Gujarat understands. Write दादी, not पितामही; खाना, not भोजन.

## 4. Pictures

- Use `P('name')` for story drawings. Until the drawings exist (`STORY_ART = false`), `STAND_IN` maps each one to the nearest picture we already have.
- **Put together from the parent's own drawings:** `python art/make_combos.py` makes pictures like *the girl and her mom* or *the dog in front of the house* from drawings that are already in `app/pictures`. Add a row there for a new one, and look at the result.
- New drawings go in `PICTURE_PROMPTS.md`. The parent makes them, and `art/make_pictures.py` turns them into `app/pictures/*.svg`.
- No crude shapes and no emojis on screen. In new lessons give pictures as `'#name'`, the mission's `emoji` field too (`'#girl-write'`, `'#book-open'`). Old lessons still write emojis, and `pictures.js` turns each into its drawing (📝 → notebook). The robot reports any emoji left on screen.

## 5. Check, test, record

1. **Text, words and time:** `node tools/story_check.mjs`. It must say "nothing to fix". The table shows her turns, the longest listening page and the Hindi share of each part.
2. **Robot:** `tools/test_play.py` at 360x640 (a small phone), 390x844 and 1366x650 (a laptop window). It must report no emojis, nothing cut off and no errors (see `testing.md`). Look at the screenshots.
3. **Voice:** record the new lines on the PC, run `tools/voice_check.py`, and after the deploy do the same on the server (see `voice.md`). Ask the parent to listen to the Hindi lines, because Claude can't.
4. **Localhost first:** show the parent the preview before deploying, unless they said "deploy".
