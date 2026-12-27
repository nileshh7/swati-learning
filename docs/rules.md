# Working rules from the parent

**Talking with the parent**
- Plain, short words; they are not a developer.
- **No multiple-choice dialogs.** Explain in text. Show a plan as one HTML page of Mermaid charts (`PLAN_*.html`, gitignored) that they can open, select text in and comment on.
- When a choice is needed, state the recommended default and ask in words.
- Let them finish explaining before deciding.

**Changes**
- **Localhost first:** show changes on the PC preview and deploy only after they say it passes, or say "deploy".
- **A comment on one spot is a rule for every similar place.** Apply it everywhere it fits, not only where it was written.
- **Problems they ask to "just note":** write them down and fix only when they say so.
- **Report honestly:** say what was tested and how, what was not, and what Claude cannot check (anything heard: voices, clips).

**Her path** (`path.md`)
- **One place for everything** ("1 stop solution"): the app opens on the path, and she never has to look for a game. New lessons get a place on the path.
- **New homework goes first.**
- When a worksheet asks HER to write or make something, the game helps her make it. It never gives her a ready answer.

**Lessons**
- **Never show a PDF.** Turn each chapter or worksheet into short interactive game lessons with speaking in them.
- **Pictures:**
  - No emojis, no crude CSS shapes.
  - Drawings come from ChatGPT image sheets the parent makes, traced to SVG.
  - Mithu the parrot is the buddy. Lively motion is welcome.
- **Audit with tools, not by eye:** the robot, the emoji scan, and lines checked against their pictures.
- **Tracing:** always a line to trace (never a blank screen). Forgiving lifts and joins. The ink follows the neat letter. Test with child-like strokes.
- **Stories and teaching:** see `making-stories.md` and `teaching-method.md`.
  - Book text word for word.
  - Whole sentences at natural speed. Only a long one takes two pages.
  - Each word explained once, and no English again after the Hindi. Little text on the screen.
  - A question after almost every page.
  - English with fading Hindi help.

**Privacy and safety**
- **Keys:** never print or commit them (`gemini_api.json`, `/etc/learn/secrets.env`).
- **Passwords and PINs:** never ask for them in chat.
- **Her name:** take it out before sending text to Google (`forCloud`).
- **Voice clips:** private, admin only, deleted after 7 days.
- **Never commit:** `data/`, `homeworks/`, `ebooks/`, `voice_log.txt`, `app/voice/`, `art/incoming/`, `art/cut/`, `PLAN_*.html`, `*.apk`, `SWATI_NOTES.md`, `DOWNLOAD_NOTES.md`. Never deploy PDFs.
- **The other sites on the shared server:** never touch them (`server-deploy.md`).
- **Processes:** stop only the ones you started.
- **Commands:** no `rm` with wildcards on relative paths.
