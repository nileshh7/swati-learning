# How Mithu teaches English

The goal is **strong English**. Swati is in an English-medium school but finds long English sentences hard. Simple Hindi is a **bridge**, not the destination. It helps her understand, then fades out word by word. The plan the parent approved, with all its what-if charts, is `PLAN_teaching_method.html` (project root, gitignored).

Code: `app/engine.js` (teach, tap, choose, speak, make, match, main loop) and the helpers in `app/lessons/english-homework.js` (`listen`, `askQ`, `tapQ`, `build`, `sayIt`, `tenseGame`, …).

## What her data says (25 Dec 2026)

This is why the stories were rebuilt. Look at the newest data before changing the method again (`logs.md`, the report, `SWATI_NOTES.md`).

- **She leaves while she is only listening.** On 22, 23 and 24 Dec she left a story each time during a long listening or waiting stretch. One page lasted 44 s.
- **She is quick and happy when she does something:** tapping, matching, building.
- **Her teacher's first wish is full sentences.** She answers in single words and forgets the capital letter and the full stop. Much text on a page frightens her.
- **She finds tricks.** She noticed when the right answer was always first, and she would notice "it is always No".
- **Long repeats annoy her:** the English again after the Hindi, or a word explained twice.

## The rhythm: listen a little, then it is her turn

1. **Listening page** (`listen`), **at most about 16 s**.
   - Mithu reads one book sentence in English, word for word, at natural speed. The picture changes with his voice.
   - Then short Hindi that explains by asking and answering: *"Huge मतलब बहुत बड़ा, castle मतलब महल। मिया और दादी कहाँ रहती थीं? In a huge castle!"* The English is not said again after it.
   - At most 2 word cards pop up when their words are said.
   - A long sentence takes two pages; the second says the rest.
2. **Her turn, after every page.** She taps a picture, answers Yes or No, or speaks.
   - **This holds for every game, also Hindi, EVS and Maths:** never two pages of only listening one after the other, and at most about 16 s until she can do something. (Only the short page that tells what a story is about may stand before the first sentence.) `tools/path_check.mjs` warns above 20 s, and `tools/real_time.py` measures it with the real voice. (On 27 Dec it found up to 37 s at the start of 10 games of her first week. Now a small game stands between the pages.)
   - **Older lessons with one long page:** after about 12 s Mithu stops. He goes on when she taps Next, or by himself after 6 s (`LISTEN` in `teach`, `engine.js`).
3. **She builds the full answer** (`build`), one piece at a time, with the full stop last. Mithu asks for each piece with a **whole question, with its Hindi under it**: *Who saw the puppy? Puppy को किसने देखा?* **Never a bare question word** ("Who?", "Did what?"): on 28 Dec she got 13 of 25 sentences wrong at first, 9 of them at the bare "Who?", and the parent saw that the question words themselves stopped her. Whole questions about the same stories she had answered. After a first wrong piece she hears the question in Hindi and has time to think; after a second one the whole sentence, and the right piece pulses. Every full answer the school worksheet wants is built by her in this way.
   - **First the sentence, then the question words.** `Picture sentences` (`english-picture-sentences.js`, `make` with `like: true`) teaches how a sentence is put together before she needs any question word: she hears it, the empty places show little pictures, she finds the words by reading them, and one part changes from sentence to sentence. In the last ones the places are empty (`bare`). A wrong word is read to her, then the sentence again. One question word comes at the end, in a full question with its Hindi (Who = कौन). Next level when about 8 of 10 are right at once on two days.
   - **Then she reads alone.** `I read it myself` (`english-read-myself.js`, a `choose` page with `read`): a picture and a short sentence, and Mithu does not say it. True, or false? A tap on a word says that word (the little words the, a, an together with the next one), and the diary notes it (`word-help`): those are the words she cannot read yet. After a wrong answer he reads the sentence. Three are true and three false, and a false one is often wrong only in its last word. Harder sentences when about 8 of 10 are right at once on two days.
4. **"Now you say it!"** (`sayIt`): she says the sentence she has just built.

A part ends with one or two short games: the past tense match (`tenseGame`), picture and word (`wordGame`), present or past (`nowOrPast`). It has 13–20 steps, 8–13 of them hers, and takes 4–5 minutes.

**Yes and No are balanced** (3 and 3), and picture answers are mixed each time. The checker counts them.

**True and False never make a pattern.** On 30 Dec she saw that "I read it myself" begins False, True, False, True, so her score there no longer showed her reading. A game with 4 or more of these questions has a true and a false sentence for each picture (`either`), and chance chooses at each start (`draw` of the unit; she keeps her draw when she goes on half-way). `path_check` stops a fixed order. To test whether she understands, use `find` in the same file in two pages: a blank page with only the sentence, which she reads aloud (a `speak` page with `plain`), then a question with three pictures and no sentence. So the log tells apart whether she can read it and whether she understands it.

**Speaking in small steps** (`Say it with Mithu`, `english-say-it.js`, speak kind `frame`; plan: `PLAN_small_steps.html`). On 31 Dec she was asked for her whole story and said only the words on the page, "One day, a puppy". Her recordings: 3 to 5 words are easy, with 7 words "a" and "-ed" get lost.

1. She taps one of two answers about a picture.
2. Mithu begins ("The cat …"), she says the whole sentence. Little words may be missing (`readCheck` with `small`).
3. Wrong, or quiet twice, or no try at all: they say it together, and then any try is fine.
4. Mithu says it a little longer ("Yes! The cat sleeps on the bed."). She only listens.

Three pictures, about 2 minutes. The steps: after Mithu → reads alone → **finishes his sentence (now)** → one sentence of her own → two about a picture → three pictures → a whole story. One step up only when 4 of 5 are right on two days. **No page asks for a whole story before that.**

**Harder, but step by step** (the parent, 1 Jan 2027). The app looks at that rule itself (`helpFor` in `english-say-it.js`): in part 3 and 4 Mithu says only the end ("An apple!") when she was ready on her last two days, else he still says the whole sentence first. She can go back to more help the same way. A new part with a harder step uses the same rule.

**A finished game gives 2 stars or 3, never 1.** One star frustrated her (the parent, 31 Dec). No mistake: 3 stars. How many mistakes she made is in the log and the report, and a game that was too hard still comes back.

**Speaking never costs a star**, in any game (`miss()` in `speak`: a mistake that is also `free`). The log and the report still show it.

**Mithu says exactly what is wrong.** When all her words are right and only the capital letter or the full stop is not, he says that (`MARK_SAY` in `sentence`), and the first time it is no mistake.

**Hindi is heard, English is read.** While Mithu speaks Hindi, his bubble shows the short English it belongs to, never the Hindi text.

**Pause button** (top bar, listening pages only): Mithu stops at once. On play he says the line he was in again from its start.

## Words explained once

- **Each new word is explained once** in all the stories together. The checker names any word explained twice.
- **Past verbs** always get the same simple words: *"Said, say का past tense है।"* One per page at most, the first time she ever meets the verb, and the match game at the end of the part covers the rest. What past tense means (*"Past tense मतलब भूतकाल, जो बात हो चुकी है।"*) is said once ever. "Present tense" comes once too. No harder grammar words.
- **"Every sentence starts with a capital letter and ends with a full stop"** is said once, after the first sentence she builds.

## Words that come back

- When she starts a new part, up to **3 quick "Tap the castle!" questions** come after its first page. They are about words of the parts she has finished: first the ones she got wrong, then the ones she got right on one day only.
- Two right days and a word is known. It stops coming back, and the Hindi on its pages stops.
- They are left out when she continues a part she had left.

## Her own story

**When the school asks her to write a story, she makes it.** Until 27 Dec question 5 of her worksheet ("Write a short story using the given prompts: a lost puppy, a helpful friend, a happy ending") was done with a ready story, The Lost Puppy, whose last page had the same six sentences for every child. The parent asked whether that was right. It was not: she listened to somebody else's story.

Now (`ownUnits` in `english-homework.js`):
1. **She chooses** what happens, six times: where the puppy was lost, how it was, who helped, what the friend gave, what the puppy found, what it did then. Every choice is right (a `pick` page: 3 pictures, one question).
2. **She builds that sentence** (`build`, with a whole question for each piece), so the whole story is sentences she made. The next pages follow her choices: if she took the grandma, it is "She gave it some milk."
3. **The finished story is hers.** It has Beginning, Middle and End like the boxes on the worksheet, two short sentences in each. It is kept in **My book**.
4. **Another day** she puts it in order, writes three of its sentences with the capital letter and the full stop, tells it aloud, and copies it onto the worksheet.

There are 729 different stories in it, and she can make a new one whenever she likes. Two days later the same with new prompts (a little bird, a rainy day, a kind friend): the way of making a story stays, the story is new.

The Lost Puppy is still there as a story to listen to. She tells its beginning, middle and end with a sentence starter on the screen (*"Mona saw …"*).

## Hindi homework

- **Mithu speaks only Hindi there** (`lang: 'hi'` on every page), also his praise and help.
- **One मात्रा a day**, like in her Hindi book: the letter, the letter with its sign in pink, a word that begins with it. Then she finds the sign herself, and after that she sees it next to the sign she could take it for (के and कै).
- **She often reads the first letter and guesses the rest** (चूहा → चुहा, सुराही → सूरज). So the wrong answers begin like the right one, and Mithu's help says: read the word to its end.
- **Numbers in a Hindi line are said in English** ("forty nine में से एक निकालो"), the way she learns them at school. Only गिनती (१६ to २०) is in Hindi.

## Old mistakes come back

What she got wrong in any subject comes back on its own at the start of a stop on her path, a few days later, until she gets it right (`path.md`). A question from inside a story does not: it makes no sense without the story.

## The help ladders (what-ifs)

**Tap and Yes/No questions** (`tapQ`, step.ladder):
- The answers **sleep** (dimmed) until Mithu has said the question, or for at most 9 s. No tapping before listening.
- 1st wrong answer: English hint, with the pictures flashing.
- 2nd wrong answer: the question in Hindi.
- 3rd wrong answer: the right one pulses and Mithu says "Look! This one. Tap it!".
- Quiet for 8 s: the question again, then in Hindi.

**Building a sentence** (`build`, engine `make`):
- Only the right piece goes in. A wrong one shakes, and she hears the sentence again.
- Wrong twice, or quiet for 9 s: the right piece pulses.
- However many wrong taps, it counts as one mistake.

**Speaking questions** (`askQ`, speak kind `answer` with ladder):
- **Right in English:** praise, then the full answer.
- **Right in Hindi** (a `hiKeys` word): "Right! In English we say castle. Can you say castle?". She gets one try at the English word, and it ends happily either way. A Hindi answer does not count as knowing the word.
- **Wrong:** 1st → English hint; 2nd → Hindi hint; 3rd → Mithu tells the answer and she says it after him.
- **"I don't know" / "मुझे नहीं पता":** "That's okay!", then Mithu tells the answer. **No star is lost.**
- **Quiet:** the question again, then in Hindi, then **picture buttons** (`tapBackup`, the right one first).
- **No microphone, or the server can't listen:** picture buttons straight away. Since 24 Dec a right picture here gives **no word credit** and does not count toward "harder".

**The microphone button sleeps** (dimmed, "Listen to Mithu first") while Mithu says the question or the words to say. This is the same rule as the pictures. On 24 Dec she pressed it at once and cut Mithu off after 0.1 s.

## Hindi fades per word

- `progress.words[word] = { ok: [days answered right in English], told: day it was explained, again: day }`.
- A word is **known** once it has right English answers on **2 different days**. Mithu then leaves out the Hindi of a page whose words are all known.
- A wrong answer clears that word's days (`again`), so the word goes onto the practice list and comes back first.
- Saying a sentence after Mithu, or building one, gives no word credit.
- **3 wrong in a row:** the adventure gets easier (picture buttons for speaking, Hindi on every page).
- **4 right in a row:** it gets harder (Hindi is skipped for words she met before).
- **The हिंदी button** says the Hindi of the page or question, once. The page then does not say it again. The English is repeated only when the button cut it off. Presses are counted (`hiPress`).
- **The speaker button** says the English words that are written in the bubble, also after Mithu has spoken Hindi.

## Leaving and coming back

Every lesson goes on where she stopped, also when the phone was locked or the app just closed: "Last time we stopped here. Let us go on!" Its card in the list says **Go on**.
- A story goes on at the listening page of that sentence, any other lesson at the page she was on. There is no warm-up again.
- What she answered before the break counts for the stars and is in the report. A question she meets again keeps its first answer.
- The ◀ button takes her back to earlier pages.

This is kept in `progress.resume` (`progress-data.md`).

## What the parent sees

In the report (admin):
- **Right first time**, with rows for words, making sentences and past tense.
- **Sentences she made**: right at once, or which question needed help and what she put there first.
- **Mithu's Hindi share**, which should go down over time: Mia 1 was 23% for Swati on 24 Dec, against 63% with the old method.
- "English words she knows (no Hindi needed)" and "Words to practise".
- Her told story parts.
