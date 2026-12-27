# Mithu's voice

**How a line is played** (`engine.js` `talk`):
1. A **saved recording** from `app/voice/` (index `app/voice/index.json`: line text → mp3).
2. Otherwise a **live** recording made on the spot (`/api/tts`, up to 9 s).
3. Otherwise the browser's own voice.

The diary logs every line as `played` with `src` saved, live or browser, `delayMs` and `lengthMs`.

**Who records:** `voice_maker.py`, started by `serve.py`, using the Gemini Live API with the voice "Sulafat".
- It records each line once, checks the recording against its transcript (`matches`: at least 85% of the words; Hindi at least 50%; the words not said twice), and gives up after a few bad tries.
- A recording that lasts much longer than usual is recorded again, and the shortest one is kept. The transcript is not enough: on 25 Dec lines like "Tap the gift! Tap the gift!" were found, said twice although the transcript had them once.
- **One English word alone** ("pig!") has its own instruction (`WORD_SYSTEM`): clear first and last sounds, a puff of air on p, t and k. With the usual one "pig" sounded like "big", and she has to spell and read these words. Praise words (`CHEERS`) keep the lively voice.
- **Every recording has a file name of its own** (`<line>-<sound>.mp3`), also when a line is recorded again. Phones keep these files for good and still get a new one at once. (Before 25 Dec a line recorded again kept its name, and a phone could play the old one for hours.)
- When it gives up, the log says `[voice] gave up on: <line>`. Usually the wording is the problem: reword the line.
- The key is in `gemini_api.json` on the PC and `/etc/learn/secrets.env` on the server. **Never print it, never commit it, never send it to the browser.**
- Before text goes to Google, `forCloud()` takes out her name and spells single letters as names ("d" → "dee").

**Each server has its own recordings.** `app/voice/` is not in git, so **after a deploy the new lines must be brought to the live server** (next part). When a part begins, the app asks its server for that part's missing lines, but the first ones then come late: bring them before she plays.

## After a deploy: take the PC's recordings to the live server

The PC has recorded the new lines by then, Gemini has listened to them, and the parent has heard them on localhost. So the live site gets the very same ones, in seconds:
```sh
PYTHONUTF8=1 python tools/voice_to_live.py         # says what would be copied
PYTHONUTF8=1 python tools/voice_to_live.py --go    # copies
```
- **Before that, on the PC:** every line recorded (`node tools/voice_lines.mjs lines.txt app/voice/index.json` lists none) and listened to (`tools/voice_check.py lines.txt --all`).
- It copies the lines the live server has no recording of, and the ones that were found right here while the live one was never checked. Nothing is deleted there. The list from before is kept in `data/voice-index-before.json`.
- **Letter sounds ("kuh") are never copied:** the good ones were made on the live server on 21 Dec with `phonics_voice.py`.
- First done on 27 Dec: 380 lines were missing on the live site. Recording them there would have taken 15 minutes, and checking them longer. That evening the 577 lines of the path followed.

## Record new lines, and check them

For the PC. The live server needs this only when the PC's recordings cannot be copied.

1. List the lines on the PC: `node tools/voice_lines.mjs lines.txt`. It covers every lesson, with the questions about words that come back, the help after a wrong answer, the chapter-screen lines ("Homework. Let's play: <title>!") and the engine's own lines. (On 25 Dec 106 help lines of maths and the ladder were found without a recording: she would have waited for them just when she needed help.) `node tools/voice_lines.mjs lines.txt app/voice/index.json` lists only what this PC has not recorded.
2. On the PC, `python voice_maker.py --seed lines.txt` queues the missing ones, and the running preview records them. For the live server, send them and queue them there. Lines already recorded are skipped:
   ```sh
   scp -i ~/.ssh/krushiflow_studio_setup_ed25519 -o IdentitiesOnly=yes lines.txt root@187.127.163.210:/tmp/lines.txt
   ssh -i ~/.ssh/krushiflow_studio_setup_ed25519 -o IdentitiesOnly=yes root@187.127.163.210 \
     'tr -d "\r" < /tmp/lines.txt > /tmp/l2.txt && chmod 644 /tmp/l2.txt && cd /srv/learn && runuser -u learn -- .venv/bin/python -c "
   import voice_maker as vm
   t=[l for l in open(\"/tmp/l2.txt\",encoding=\"utf-8\").read().split(\"\n\") if l.strip()]
   print(\"queued\", vm.add_to_queue(t, priority=True)); print(vm.counts())"'
   ```
3. Watch: `journalctl -u learn -f | grep voice` shows "N sentences ready, M waiting", then "all done". It records about 25 lines a minute.
4. When all are recorded, let Gemini listen to them (**Claude cannot hear audio**):
   ```sh
   PYTHONUTF8=1 python tools/voice_check.py lines.txt          # lists the lines that are said wrongly or twice
   PYTHONUTF8=1 python tools/voice_check.py lines.txt --redo   # and records those again
   PYTHONUTF8=1 python tools/voice_check.py                    # no list: every recording of this server
   ```
   - It takes the risky lines, the very long and the very short ones, about 20 a minute (whole sentences about 40). `--all` takes every line. Letter sounds ("kuh") are left out.
   - **Not while she plays, on the PC or on the live site:** hearing her answers needs the same Gemini key, and Google allows only so many questions a minute.
   - Single words are hard to recognise, for the checker too ("taught" was heard as "tart"). A line that stays wrong after two rounds needs other words.
   - On the server, run it in `/srv/learn` as the user `learn` with `.venv/bin/python`.
5. Ask the parent to listen to new Hindi lines.

## Wording that the voice gets wrong

- **`Say: X!`** is read as an order, and only "X!" is recorded. Use **`Can you say X?`**. `Listen again: X` fails the same way, and so did `Make your sentence! The puppy was sad.` (27 Dec: 7 recordings had only the sentence, and the recorder gave up on 3 more). **An order and a sentence are two lines:** a page with `model: true` says the sentence after its question.
- **An English sentence put before a Hindi one in the same line gets dropped.** Keep English and Hindi as separate lines.
- **A single letter** like "d" sounds like "the". `forCloud` spells it out.
- **A very short word alone** can sound like another one: "End!" was heard as "and" by both listeners. "The end!" is clear.
- **A Hindi syllable alone at the end of a line** ("तो बना टो।") is said too open, almost टौ. Keep it inside the line: "तो टो बन गया!", "एक लाइन हो, तो के से केला।" (The listeners cannot tell के from कै. On 27 Dec it was measured in the sound itself: the first formant is about 400 Hz in के and 700 Hz in कै.)
- **Numbers in a Hindi line** would be read in Hindi ("उनचास"). `forCloud` writes them in English words ("forty nine में से एक"), so that is what the list and the index show. Hindi digits (१६) stay Hindi.
- **`…`, emojis and markup:** leave them out of spoken text.

## When Mithu is silent or late

- **Silent for seconds at a chapter screen:** the line "<lesson>. Let's play: <unit>!" has no recording there. `tools/voice_to_live.py` lists and copies what is missing.
- **The first line after she speaks starts 2–2.5 s late (Android):** the phone switching away from "call" sound mode. Since 24 Dec the mic has no echo cancelling and closes only after Mithu's reply. Check `delayMs` of the `played` line after a `speak` entry in the diary.
- **`src: live` with a high `delayMs`:** the line had no recording yet. Queue it.
