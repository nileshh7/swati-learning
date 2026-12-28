# Something is wrong: symptom → cause → where to look

Start with her diary (`logs.md`). Every row below says what the diary shows.

## Microphone and speaking

| symptom | likely cause | look / fix |
|---|---|---|
| "Ask a grown-up to allow the microphone" on a phone | the preview opened as plain http on a Wi-Fi address (diary `err mic`, `detail not-secure`), or permission refused (`NotAllowedError`) | use the live site, or the preview's https :8443 address; allow the microphone in the phone settings. `listening.md` |
| Every spoken answer turns into picture buttons, and no clips are saved | the server refused the upload: diary `speak err offline`, `detail http 500` | nginx `access.log` (500 on `POST /api/listen`), then `error.log`. **24 Dec:** `open() "/var/lib/nginx/body/…" failed (13: Permission denied)`, nginx's temp folders blocked during other work on the server. The learn site now keeps uploads in memory. `server-deploy.md` |
| `detail http 503` | all Gemini listeners failed | `journalctl -u learn`; try again later |
| `detail http 429` | 300 clips that day | `speech_check.PER_DAY` |
| Mithu "hears" the wrong words | the listeners guessed wrong, sometimes even in another language ("Was ist das?") | the clip's `.json` (what each listener heard, and how fast). If another listener had it right but came late: `WAIT_MORE` and `_fits` in `speech_check.py`. The parent marks "heard wrong" in the report; tune the `keys` or `SAME` in `listen.js` |
| She presses before Mithu finishes, and Mithu is cut off | before 24 Dec the button was live at once | the button now sleeps while Mithu says the question or the words (`hush` in `speak()`) |
| Mithu's reply comes 2–2.5 s late after she speaks (Android) | phone sound-mode switch when the mic closes | diary `delayMs` of the line after `speak`. Since 24 Dec: no echo cancelling, and the mic closes after the reply. If still slow, try keeping the mic open between speaking steps. |
| Mithu says "Let us go on!" and does not wait for her | until 28 Dec "Say it with me" went on by itself when the microphone was blocked (diary `speak err mic NotAllowedError`), for a guest, or after 20 s of quiet | fixed in `stuck()` and `nudge()` of `speak()` in `engine.js`: the page waits and shows Try again and Next. Allow the microphone on that phone, and log in as the child, not as Guest. `listening.md` |

## Voice

| symptom | likely cause | look / fix |
|---|---|---|
| Silence for seconds, then the line, `src: live` | the line was not recorded on this server | on the live site: `tools/voice_to_live.py` says what is missing and copies it from the PC (`voice.md`) |
| Mithu stops in the middle of a sentence, "like a network problem" | the recording was played while it was still coming, on a weak phone line | diary: `lengthMs` more than about 800 ms over the length of the recording. Since 28 Dec a line is played only when all of it is here (`wholeVoice`), and the lines of this page and the next two are fetched ahead (`voicesAhead`, `engine.js`). A very weak line now gives a wait before the sentence (`delayMs`), at most 5 s, then it plays as before |
| A line is cut short or a word is missing, or `[voice] gave up on:` in the log | wording the voice treats as an order (`Say: X!`), or English before Hindi in one line | reword: "Can you say X?", separate EN and HI lines |
| Mithu says a line twice, leaves words out, or says something strange ("must reply", "Indian English accent, pace lively") | the recording itself is wrong: Gemini said a short line twice, or read its own instructions aloud | `tools/voice_check.py` lists such recordings and `--redo` records them again (`voice.md`). Each server has its own recordings, so check there too |
| English sounds odd inside a Hindi line | expected: Gemini reads English words inside Hindi lines | have the parent listen; simplify the line |

## Progress and lessons

| symptom | likely cause | look / fix |
|---|---|---|
| Stars or words missing after playing | saves failed: diary `save-failed`, nginx 500 on `PUT /api/progress` | saves are tried again and kept on the device, and copies from two devices are joined (`progress-data.md`). The file as it was on an earlier day: `data/progress/old/` |
| Her stars look wiped out or old on `localhost` / `:8443` | the PC preview has its own copy of her progress; the live one is complete | compare with the live file, then bring it over: "Showing her real stars on the PC preview" in `progress-data.md` (25 Dec) |
| She has to do pages again that she had done | before 25 Dec her page was kept only with the back button, and only in stories. Now a lesson begins again only when it has changed since (another number of pages) | diary: `unit-start` with `from`, and the `away` before it; `resume` in her progress file |
| The game stays on "Loading…" or says "The game did not come" | a file or her progress did not arrive: weak internet, or the server is down | the page tries 3 times by itself, then shows "Try again" (`noGame` in `app/index.html`). Diary `start-retry` says how often that happens. If it never opens anywhere: `systemctl status learn`, `journalctl -u learn` |
| A lesson is locked | parts unlock in order for a child | finish the earlier part; the admin opens everything |
| The PC preview shows different progress from the live site | they do not share data | expected |
| Hindi stopped too early for a word | the word had 2 right days | `progress.words`; picture taps after a microphone problem no longer count (since 24 Dec) |
| Hindi never fades | wrong answers clear the days (`again`); Hindi answers don't count | `progress.words`; the report lists words to practise |
| She always taps the first answer | answers in the same place, or tapped before listening | `pick()` mixes the places; answers sleep until the question is said |

## Lessons and building

| symptom | likely cause | look / fix |
|---|---|---|
| Warning "Mia: the bites are not the book sentence" | the bites don't join to the exact text | `tools/story_check.mjs`; fix the bites (`making-stories.md`) |
| She quits on a page | too long or too hard. 24 Dec: a 35 s listen-only page | diary `step` `seconds` and `quit`; shorten the page or add a tap |
| A button, the microphone or a word runs off the screen or out of its card | a small phone, many or long pieces | the game makes room by itself: `fit`, `squeeze` and `keepIn` in `engine.js`. The robot reports it as "cut off"; look at the page in her screen size (diary `unit-start`, `screen`). Shorter pieces help |
| A picture is missing on a page | the file is missing or came too late | the robot reports "a picture did not come"; check `app/pictures/<name>.svg` |
| An emoji or `#name` shows on screen | an emoji in a lesson, or a picture name without its file | the robot reports "emojis on screen"; check `app/pictures/<name>.svg` |
| The robot hangs on a speaking step | it pressed the sleeping mic | wait for `.speak-box:not(.asleep)` |
| A Python script crashes on Hindi text on Windows | console encoding | `PYTHONIOENCODING=utf-8` |
| Chrome on the phone says "This app cannot be installed" | the install file (`app/manifest.webmanifest`) or its icons are behind the login: Chrome asks for them without the login cookie and gets the login page | they must be in `PUBLIC` in `serve.py` (since 28 Dec), so no child's name in them. Check without a login: `curl -s -o /dev/null -w '%{http_code}' https://learn.krushiflow.com/app/manifest.webmanifest` gives 200, not 302 |
