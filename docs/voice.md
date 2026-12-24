# Mithu's voice

**How a line is played** (`engine.js` `talk`):
1. A **saved recording** from `app/voice/` (index `app/voice/index.json`: line text → mp3).
2. Otherwise a **live** recording made on the spot (`/api/tts`, up to 9 s).
3. Otherwise the browser's own voice.

The diary logs every line as `played` with `src` saved, live or browser, `delayMs` and `lengthMs`.

**Who records:** `voice_maker.py`, started by `serve.py`, using the Gemini Live API with the voice "Sulafat".
- It records each line once, checks the recording against its transcript (`matches`: at least 85% of the words; Hindi at least 50%), and gives up after a few bad tries.
- The log then says `[voice] gave up on: <line>`. Usually the wording is the problem: reword the line.
- The key is in `gemini_api.json` on the PC and `/etc/learn/secrets.env` on the server. **Never print it, never commit it, never send it to the browser.**
- Before text goes to Google, `forCloud()` takes out her name and spells single letters as names ("d" → "dee").

**Each server records its own voice.** `app/voice/` is not in git. The live server has its own copy, so **new lines must be queued on the server after a deploy**. The PC preview records only what it plays.

## Queue new lines on the live server

1. List the lines on the PC: `node tools/voice_lines.mjs . lines.txt`. It covers every English homework unit (the maths homework needs the browser and is skipped), the chapter-screen lines ("Homework. Let's play: <title>!") and the engine's fixed lines.
2. Send them and queue the missing ones. Lines already recorded are skipped:
   ```sh
   scp -i ~/.ssh/krushiflow_studio_setup_ed25519 -o IdentitiesOnly=yes lines.txt root@187.127.163.210:/tmp/lines.txt
   ssh -i ~/.ssh/krushiflow_studio_setup_ed25519 -o IdentitiesOnly=yes root@187.127.163.210 \
     'tr -d "\r" < /tmp/lines.txt > /tmp/l2.txt && chmod 644 /tmp/l2.txt && cd /srv/learn && runuser -u learn -- .venv/bin/python -c "
   import voice_maker as vm
   t=[l for l in open(\"/tmp/l2.txt\",encoding=\"utf-8\").read().split(\"\n\") if l.strip()]
   print(\"queued\", vm.add_to_queue(t, priority=True)); print(vm.counts())"'
   ```
3. Watch: `journalctl -u learn -f | grep voice` shows "N sentences ready, M waiting", then "all done". It records about 25 lines a minute.
4. Ask the parent to listen to new Hindi lines. **Claude cannot hear audio.**

## Wording that the voice gets wrong

- **`Say: X!`** is read as an order, and only "X!" is recorded. Use **`Can you say X?`**.
- **An English sentence put before a Hindi one in the same line gets dropped.** Keep English and Hindi as separate lines.
- **A single letter** like "d" sounds like "the". `forCloud` spells it out.
- **`…`, emojis and markup:** leave them out of spoken text.

## When Mithu is silent or late

- **Silent for seconds at a chapter screen:** the line "<lesson>. Let's play: <unit>!" was never queued. Queue it.
- **The first line after she speaks starts 2–2.5 s late (Android):** the phone switching away from "call" sound mode. Since 24 Dec the mic has no echo cancelling and closes only after Mithu's reply. Check `delayMs` of the `played` line after a `speak` entry in the diary.
- **`src: live` with a high `delayMs`:** the line had no recording yet. Queue it.
