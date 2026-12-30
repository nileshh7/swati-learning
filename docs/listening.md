# Her microphone and speech checking

**Flow:**
1. **Hold to talk.** She holds the red button while she talks (a quick tap instead means: tap to start, tap again to stop). `engine.js` `speak()` handles this, with `listen.js` recording.
2. **Mic opens early.** It opens when a speaking question appears, so her first sound isn't cut. `openMic`: no echo cancelling (Mithu is always quiet while she records), noise suppression and auto gain on.
3. **The button sleeps while Mithu talks.** It stays dimmed while Mithu says the question or the words to say (at most 9 s), so she hears what to say first.
4. **The clip goes to the server.** `POST /api/listen` → `speech_check.py`. Three Gemini listeners write down what they hear, *without* being told the answer.
   - The first answer is used at once when it looks like what she was asked. When it does not, the game waits for the others, at most `WAIT_MORE` (5 s) from the start: one of them has often heard it right.
   - Since 27 Dec this also counts for "Say it with me" (`echo`, 6 of 10 words are enough). Before, the first answer was always taken there: that day "What's that sound?" came back as "Was ist das?", and "Mia wrote Grandma…" as "miraculous grow brother…", though another listener had enough of the words. That was 2 of her 7 sentences.
   - To try another rule, replay the kept clips: each `.json` has every listener's words and how long they took (`heard_by`).
5. **The answer is compared on her device.** `listen.js` `hasAny` (key words) and `readCheck` (each word), loosely: sounds-alike and common mishearings (knight/night, lamb/lam).
   - On a blank page (`plain`: only a sentence, no picture) the words that change from one sentence to the next (`keys`) must be those very words: loosely, bus and bed also counted as box. The other words stay loose. On 30 Dec this rule was tried on her 36 kept English clips: no short word she really said was refused, only the endings of long words (played/play), and those are never keys.
   - Hindi words count only when the step accepts Hindi (`hindi: true`).
   - "I don't know" in English or Hindi is recognised.

**Clips are kept 7 days** in `data/clips/` on the server (private, admin only, never in git), with what she was asked, what each listener heard, and the game's verdict. In the report the parent can play a clip and mark it "heard wrong". Those marks are the ground truth, because Claude can't listen.

**Limits:** 300 clips per player per day (`speech_check.PER_DAY`). Guests can't use the microphone.

## When it fails

The engine never gets stuck, and **never goes on without her** (since 28 Dec):
- a ladder question turns into picture buttons;
- "Say it with me" (`echo`) and all other questions stay on the page, say what is wrong, and show **Try again** and **Next**. A guest gets only Next: the server does not listen to guests (`detail http 403`);
- when she stays quiet at an `echo`, Mithu says it once more, then a Next button comes and the microphone keeps waiting.

Until 28 Dec an `echo` went on by itself ("Let us go on!") when the microphone was blocked, and after about 20 s of quiet. That day all 5 of Swati's speaking turns were lost that way, and she said Mithu does not wait for her.

The diary records a `speak` line with `err` and `detail`:

| diary | means | look at |
|---|---|---|
| `err: mic`, `detail: not-secure` | plain http on a Wi-Fi address: the browser gives no microphone at all | use the live site, or `https://<PC IP>:8443` for the preview (the http address redirects there) |
| `err: mic`, `detail: NotAllowedError` | microphone permission refused or closed | phone settings: allow the microphone for the site or app |
| `err: offline`, `detail: http 500` | **the server or nginx refused the upload.** 24 Dec: nginx could not write its temp folder | nginx `error.log`; see `troubleshooting.md` |
| `err: offline`, `detail: http 503` | all Gemini listeners failed | `journalctl -u learn`; Gemini status |
| `err: offline`, `detail: http 429` | the daily clip limit was reached | `speech_check.PER_DAY` |
| `err: offline`, `detail: network` | no answer at all (phone offline, server down) | the phone's internet; `systemctl status learn` |

Diaries from before 24 Dec only say `offline`.

**The phone over Wi-Fi to the PC preview:** `serve.py` opens an https door on port 8443 with a self-signed certificate (`data/home_https/`). The phone warns once: tap Advanced, then Proceed.
