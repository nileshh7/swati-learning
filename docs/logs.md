# Logs: what happened when she played

**Times:**
- The diary's `at` is the **device's clock (IST)**.
- Server logs, nginx and clip file names are **UTC**. IST = UTC + 5:30.

| what | live server | PC preview |
|---|---|---|
| **Play diary**: every line, step, answer | `/srv/learn/voice_log.txt` | `voice_log.txt` |
| Progress | `/srv/learn/data/progress/<user>.json` | `data/progress/` |
| Voice clips (7 days) | `/srv/learn/data/clips/<UTC time>-<id>.mp3 / .json` | `data/clips/` |
| App service | `journalctl -u learn` | the console window |
| Web server | `/var/log/nginx/access.log`, `error.log` (rotated daily: `.1`, `.2.gz`, …) | none |

## The diary (`voice_log.txt`)

One JSON object per line: `{at, who, device, ev, ...}`. Test runs (`__fast`) are not logged. Events:

| `ev` | fields | tells you |
|---|---|---|
| `played` | `src` (saved/live/browser), `delayMs`, `lengthMs`, `rate`, `text` | each line Mithu said. `lengthMs` well under normal means it was cut off (she pressed or tapped). `delayMs` over 1.5 s means a slow start. |
| `step` | `unit`, `n`, `of`, `type`, `label`, `seconds`, `tries`, `quit`, `nav`, `again` | each page; `quit: true` = she left here |
| `speak` | `kind`, `heard`, `ok`, `try`, `mode`, `dontKnow` | each spoken answer |
| `speak` with `err` | `err`, `detail`, `secure`, `page` | the microphone or listening failed: see `listening.md` |
| `speak-tap` | `why` (offline, mic, silent, quiet, easy) | picture buttons were given instead of speaking |
| `unit-done` | `stars`, `mistakes`, `hiShare`, `hiPress` | a part finished |
| `harder` / `easier` | `unit` | the adventure changed level |
| `live` | `ok`, `ms`, `text` | a line recorded on the spot |
| `save-failed` / `save-ok-again` / `save-unsent-dropped` | `status` | progress saving trouble (`progress-data.md`) |

## Getting Swati's logs

Read-only; copy the files to the scratchpad first:
```sh
K=~/.ssh/krushiflow_studio_setup_ed25519; H=root@187.127.163.210
scp -i $K -o IdentitiesOnly=yes $H:/srv/learn/data/progress/swati.json $H:/srv/learn/voice_log.txt <scratch>/
python tools/diary.py <scratch>/voice_log.txt swati 2026-12-24      # her day, line by line
ssh -i $K -o IdentitiesOnly=yes $H 'grep "api/listen\|api/progress" /var/log/nginx/access.log | tail'   # status codes
ssh -i $K -o IdentitiesOnly=yes $H 'grep "$(date -u +%Y/%m/%d)" /var/log/nginx/error.log | tail'      # nginx errors today
```
`python -X utf8` or `PYTHONIOENCODING=utf-8` is needed on Windows for the Hindi lines.

## How to read a session

1. **Steps:** read the `step` lines, how long each page took and where `quit` is.
2. **Speaking:** read the `speak` lines. Was she heard, and what was heard? Any `err`?
3. **For each `err`, find the server side:**
   - nginx `access.log` at the same minute (UTC), for the status code;
   - `error.log`, for the reason;
   - `journalctl -u learn`.
4. **Clips:** she played on the live site, so look at the clips of that time. Their `.json` has what each listener heard.
5. **The parent's view:** the admin report shows Hindi share, words and stories.
