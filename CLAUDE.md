# Swati's Learning Adventure

A game-style learning web app made by a parent (not a developer) for their daughter Swati. She is in Class 1 at an English-medium CBSE school. Her buddy in the game is Mithu the parrot.

- **Live:** https://learn.krushiflow.com (VPS).
- **Code:** GitHub `nileshh7/swati-learning` (private), branch `main`.
- **Lessons:** made from her school books and the homework the parent drops in `homeworks/`.

## Always

- **Plain words with the parent.** No multiple-choice dialogs: explain in text. Plans go in one HTML page of Mermaid charts (`PLAN_*.html`).
- **Localhost first.** Show the change on the PC preview, and deploy only when the parent says it passes or says "deploy".
- **A comment on one spot is a rule for every similar place.**
- **Claude cannot hear audio.** Ask the parent to listen to new voice lines and to her clips.
- **Keep secrets and private files out:**
  - Never print or commit keys (`gemini_api.json`, `/etc/learn/secrets.env`).
  - Never commit `data/`, `homeworks/`, `ebooks/`, `voice_log.txt`, `app/voice/`, `PLAN_*.html`, `*.apk`, `SWATI_NOTES.md` or `DOWNLOAD_NOTES.md`.
  - Never deploy PDFs.
- **The VPS is shared** with other sites and with the parent's brother's work. Never touch the other sites.

All the rules: [docs/rules.md](docs/rules.md)

## Where to look

| question or problem | read |
|---|---|
| **Something broke** (symptom → cause → fix) | [docs/troubleshooting.md](docs/troubleshooting.md) |
| What happened when she played (diary, server logs, clips) | [docs/logs.md](docs/logs.md) |
| **Her path**: one stop a day (more when she asks) with all subjects, its rules, making the next week | [docs/path.md](docs/path.md) |
| How Mithu teaches: bites, Hindi sandwich, help ladders, Hindi fading | [docs/teaching-method.md](docs/teaching-method.md) |
| Making a story or homework lesson, step by step | [docs/making-stories.md](docs/making-stories.md) |
| Mithu's voice: recording, queueing lines, wording rules | [docs/voice.md](docs/voice.md) |
| Her microphone and speech checking | [docs/listening.md](docs/listening.md) |
| Progress, word memory, saving, the report | [docs/progress-data.md](docs/progress-data.md) |
| Server, nginx, deploy, the PC preview | [docs/server-deploy.md](docs/server-deploy.md) |
| Tests, the robot, checkers | [docs/testing.md](docs/testing.md) |
| The Android app | [docs/android.md](docs/android.md) |
| Picture prompts for new drawings | [PICTURE_PROMPTS.md](PICTURE_PROMPTS.md) |

## Code map

- **Python server**
  - `serve.py`: the server. Static files plus the `/api/*` routes: login, progress, listen, tts, log, admin.
  - `auth.py`: logins (username plus PIN, admin password).
  - `accounts.py`: players and progress files.
  - `voice_maker.py`: Mithu's voice, recorded by Gemini.
  - `speech_check.py`: what she said, heard by Gemini.
  - `clips.py`: her clips, kept 7 days.
  - `voice_report.py`: a summary of the play diary.
- **The game** (`app/`)
  - `app/app.js`: screens (home with her path, treasure, My book, map, chapters), report, progress saving.
  - `app/path.js`: the rules of her path: what comes next, what comes back, old mistakes.
  - `app/engine.js`: plays a unit. Step types are teach, tap, choose, speak, trace, mission, story, pick (she chooses) and others, plus the help ladders and word memory.
  - `app/listen.js`: microphone, recording, comparing words.
  - `app/pictures.js`, `app/icons.js`, `app/style.css`, `app/pictures/*.svg`.
- **Lessons:** `app/lessons/*.js`, one file per lesson, registered in `app/lessons/index.js`.
  - `path.js`: the stops of her path, what she plays each day.
  - Homework: `english-homework.js` (Mia's Little Lamb 1–4, her own stories, The Lost Puppy 1–4), `math-homework.js`, `hindi-homework.js`.
  - Short games for her mistakes at school: `math-tricks.js`, `evs-games.js`.
- **Other folders**
  - `deploy/`: nginx site, systemd service, `update.sh`.
  - `tools/`: the robot and checkers.
  - `art/make_pictures.py`: turns image sheets into SVGs.
  - `android/`: the WebView app.
