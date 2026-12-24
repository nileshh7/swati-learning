# Making a story or homework lesson

Examples to copy: `miaUnits` (Mia's Little Lamb 1–4) and `puppyUnits` (The Lost Puppy 1–4), both in `app/lessons/english-homework.js`. How the teaching works is in `teaching-method.md`.

## 1. Find the real text

- The parent drops school worksheets in `homeworks/` (gitignored, never deployed). Each worksheet question becomes a short lesson with speaking in it.
- **Use the book's text word for word.** When a worksheet asks about a story, find it in her textbook (`ebooks/`, PC only).
  - Mia's Little Lamb is from *Ride to Read 1B*, chapter 7.
  - If the story isn't in her books, say so and use a real story the parent picks. The Lost Puppy (Mona and Max) is one the parent found online.
  - Never make up a story.
- Never put PDFs or ebook pages in the game.

## 2. Cut it into parts

- **A part:** about 3–5 book sentences, about 20 steps, about 5 minutes.
- **Unit ids:** keep an old unit's id for part 1 (stars and unlocking stay right), then add new ids (`hw-story`, `hw-story-2`, …).
- **Order:** parts unlock one after another for a child; the admin opens everything.
- **Each part has:** `preview(english, hindi1, hindi2)`, then the sentences, then 3 English-only review questions (`tapQ(..., { noHi: true })`), then a "What happens next? Play … N" page. The last part ends with the mission.
- **Retell (worksheet "tell a story"):** a `tell(part, say, pic, hint, sayHi)` after the beginning, the middle and the end. It counts only with story words (`keys`); the second try always counts.

## 3. Write each sentence with `sentence({ text, bites, echo, echoSay, question })`

- **`text`:** the book sentence, or a list of 1–2 short sentences. The bites joined with spaces must equal it **exactly**; the checker warns if not.
- **`bite(english, picture(s), { hi, words, cards, tip })`**
  - **english:** 3–5 words of the book.
  - **pictures:** one `'#name'`, or a list `['#first', ['cue words', '#second']]`. The second picture shows when the voice reaches the cue words.
  - **`hi`:** a short, simple spoken Hindi meaning. Keep easy English words inside it in Latin letters, e.g. `मिया guitar बजाती थी।`. Leave it out for easy bites (English only).
  - **`words`:** the bite's key English words, for word memory and fading.
  - **`cards`:** at most 2 `[english, hindi]` pairs.
  - **`tip`:** `[id, hindi line]`, said the first time only. Use one for past forms and is/are/was/has/had.
  - **Quotes:** a quote mark left without its partner (the quote goes on in the next bite) is hidden in the bite automatically.
- **`echo`:** the short phrase for "Say it with me". It must appear exactly in one bite. `echoSay` is optional, e.g. "Say it like Mona!".
- **`question`:** one of these:
  - `askQ({...})`, a speaking question with the whole ladder. It needs:
    - `q`, `hi` (the Hindi question), `answer` (the full English answer);
    - `keys` (English words that count). **English words written in Hindi letters go in `keys`**: पार्क, मम्मी, पपी, ब्रेड;
    - `hiKeys` (real Hindi answers): महल, घर, पानी;
    - `recast` and `recastWord`, `tellAnswer`;
    - `enHint` and `hiHint`, `tapBackup` (2 pictures, the right one first), `words`.
  - `tapQ(pick(...), { hint, hi, words })`, picture tap (at most 3 pictures, each with a word of 7 letters or fewer).
  - `tapQ(yesNo(...), { hint, hi, words })`, Yes or No, with an `after` line saying what really happened.
  - Mix them: about one spoken question per two sentences keeps the story moving.

### Wording rules for the voice (Gemini)

- **Never `Say: castle!`:** the voice takes it as an order and records only "castle!". Write **`Can you say castle?`**.
- **One language per line.** English and Hindi lines stay separate.
- **No `…` and no emojis** in spoken lines.
- **Hindi:** simple everyday Hindi a 6-year-old in Gujarat understands. Write दादी, not पितामही; खाना, not भोजन.

## 4. Pictures

- Use `P('name')` for story drawings. Until the drawings exist (`STORY_ART = false`), `STAND_IN` maps each one to the nearest picture we already have.
- New drawings go in `PICTURE_PROMPTS.md`. The parent makes them, and `art/make_pictures.py` turns them into `app/pictures/*.svg`.
- No emojis on screen. In new lessons give pictures as `'#name'`, the mission's `emoji` field too (`'#girl-write'`, `'#book-open'`). Old lessons still write emojis, and `pictures.js` turns each into its drawing (📝 → notebook). The robot reports any emoji left on screen.

## 5. Check, test, record

1. **Bites and help:** `node tools/story_check.mjs app/lessons/english-homework.js lines.txt`. It shows bite-join warnings, missing ladder help, duplicate question ids, and the Hindi share per part.
2. **Robot:** `tools/test_play.py`, at phone and laptop size (see `testing.md`). Look at the screenshots.
3. **Voice:** after the deploy, queue the new lines on the server, and also the chapter screen line `"Homework. Let's play: <title>!"` for every new part (see `voice.md`). Ask the parent to listen to the Hindi lines, because Claude can't.
4. **Localhost first:** show the parent the preview before deploying, unless they said "deploy".
