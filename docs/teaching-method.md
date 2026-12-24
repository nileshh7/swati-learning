# How Mithu teaches English

The goal is **strong English**. Swati is in an English-medium school but finds long English sentences hard. Simple Hindi is a **bridge**, not the destination. It helps her understand, then fades out word by word. The plan the parent approved, with all its what-if charts, is `PLAN_teaching_method.html` (project root, gitignored).

Code: `app/engine.js` (teach, tap, choose, speak, main loop) and the helpers in `app/lessons/english-homework.js` (`sentence`, `bite`, `askQ`, `tapQ`, `preview`).

## One book sentence = four pages

1. **Bites page** (`teach`, `startHere`). The sentence is cut into bites of 3–5 words, each with its picture.
   - **Easy bite:** English only.
   - **Hard bite:** the *sandwich*: English, then its short Hindi meaning, then English again.
   - **Word cards:** at most 2 pop up on the picture, the English word with its Hindi under it.
   - **Grammar tip:** said only the first time she meets the word, e.g. *live → lived*, *have/has → had*, *am/is/are → was/were*. `mem.tipHeard` and `markTip` track this.
2. **Say it with me** (`speak`, kind `echo`). She says one short bite after Mithu. It always ends happily within two tries.
3. **Whole sentence** (`teach`, auto). Mithu says the book sentence in English, with the pictures changing as he speaks.
4. **Question**, asked in English. The question word shows its Hindi on a chip (`Where = कहाँ`). The full Hindi question is only help.

Each part starts with a **preview**: one English line, then 2 short Hindi lines about today's part, then "ध्यान से English सुनो!". It ends with **3 English-only review questions**, then "What happens next? Play … to find out!". One part is about 5 minutes and about 20 steps.

## The help ladders (what-ifs)

**Tap and Yes/No questions** (`tapQ`, step.ladder):
- The answers **sleep** (dimmed) until Mithu has said the question, or for at most 9 s. No tapping before listening.
- 1st wrong answer: English hint, with the pictures flashing.
- 2nd wrong answer: the question in Hindi.
- 3rd wrong answer: the right one pulses and Mithu says "Look! This one. Tap it!".
- Quiet for 8 s: the question again, slower, then in Hindi.

**Speaking questions** (`askQ`, speak kind `answer` with ladder):
- **Right in English:** praise, then the full answer.
- **Right in Hindi** (a `hiKeys` word): "Right! In English we say castle. Can you say castle?". She gets one try at the English word, and it ends happily either way. A Hindi answer does not count as knowing the word.
- **Wrong:** 1st → English hint; 2nd → Hindi hint; 3rd → Mithu tells the answer and she says it after him.
- **"I don't know" / "मुझे नहीं पता":** "That's okay!", then Mithu tells the answer. **No star is lost.**
- **Quiet:** the question again, slower, then in Hindi, then **picture buttons** (`tapBackup`, the right one first).
- **No microphone, or the server can't listen:** picture buttons straight away. Since 24 Dec a right picture here gives **no word credit** and does not count toward "harder".

**The microphone button sleeps** (dimmed, "Listen to Mithu first") while Mithu says the question or the words to say. This is the same rule as the pictures. On 24 Dec she pressed it at once and cut Mithu off after 0.1 s.

## Hindi fades per word

- `progress.words[word] = { ok: [days answered right in English], tip: first day, again: day }`.
- A word is **known** once it has right English answers on **2 different days**. Mithu then leaves out the Hindi of a bite whose words are all known.
- A wrong answer clears that word's days (`again`), so the word goes onto the practice list.
- **3 wrong in a row:** the adventure gets easier (picture buttons for speaking, Hindi for every bite).
- **4 right in a row:** it gets harder (Hindi is skipped for words she met before).
- **The हिंदी button**, next to the speaker, plays the current bite's or question's Hindi, then the English again. Presses are counted (`hiPress`).

## Leaving and coming back

If she leaves halfway, the part starts again at the bites page of that sentence ("Last time we stopped here. Let us go on!"). This is kept in `progress.resume`.

## What the parent sees

In the report (admin):
- **Mithu's Hindi share**, which should go down over time: Mia 1 was 23% for Swati on 24 Dec, against 63% with the old method.
- "English words she knows (no Hindi needed)".
- "Words to practise".
- Her told story parts.

## Rules that came from watching her

- **Story pages:** one sentence a page, read slowly (rate 0.85 and a 1 s pause), a quick question after almost every page, and pictures timed to the voice. More in `making-stories.md`.
- **English and Hindi are always separate voice lines:** Gemini dropped an English sentence put before a Hindi one.
- **No listen-only stretch too long:** she left on 24 Dec during a 35 s page with two bites and two tips. The longest pages are about 44 s. Watch the diary's `step` seconds.
