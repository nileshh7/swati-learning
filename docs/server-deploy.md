# Server and deploy

- **Live site:** https://learn.krushiflow.com, on a Hostinger VPS (Ubuntu 24.04), IP 187.127.163.210.
- **Login from the PC:** `ssh -i ~/.ssh/krushiflow_studio_setup_ed25519 -o IdentitiesOnly=yes root@187.127.163.210`. This setup key gives root; the parent's notes say to remove it when setup is done.
- **The app:** `/srv/learn`, run by the user `learn`, with its own `.venv`.
  - Service: `learn.service` on 127.0.0.1:8070 (`deploy/learn.service`).
  - Gemini key: `/etc/learn/secrets.env` (root only).
  - Drawings, code and lists are sent zipped by `serve.py` (`send_head`), about a third of the size. The pictures of one story part are over 1 MB otherwise. The list of recordings is sent again only when it has changed. On weak mobile data the game now opens in about 3 s the first time and 1 s after that (before: 6 s and 3 s).
- **nginx site:** `/etc/nginx/sites-available/learn.krushiflow.com`, from `deploy/learn.nginx.conf` with LEARN_DOMAIN replaced.
  - Certificate via certbot webroot `/var/www/learn-acme`.
  - nginx 1.24: use `listen 443 ssl http2;`.
- **Code:** GitHub `nileshh7/swati-learning` (private), branch `main`. The server pulls with a read-only deploy key.

## The server is shared: be careful

The same VPS and the same nginx also run krushiflow.com (with the Mahabharat and herday app APIs), 3d.krushiflow.com, staging.krushiflow.com, veecredit.com, staging.veecredit.com, pgs-portal, and code editors (code.krushiflow.com, code.veecredit.com).
- **Never change their files.**
- **Before reloading nginx:**
  - Run `nginx -t`.
  - Check that no other site's config changed since the last reload (`find /etc/nginx -newer` the running workers' start time). Otherwise a reload would put someone else's half-done change live.
- **After any nginx change,** check that every site still answers (see the loop below).
- **The parent's brother works on this server too,** through the code editor, which can run with full rights. On 24 Dec, between about 15:08 and 15:40 IST, during his work, nginx's temp folders in `/var/lib/nginx` stopped being writable by nginx. Every bigger upload on every site failed with 500: Swati's voice clips and her progress saves.
  - Since then the learn site keeps uploads and replies in memory (`client_body_buffer_size 6m`, `proxy_max_temp_file_size 0` in `deploy/learn.nginx.conf`), so it no longer needs those folders.
  - The folders must stay owned by `www-data`.

```sh
for u in https://learn.krushiflow.com/login https://krushiflow.com/ https://3d.krushiflow.com/ https://staging.krushiflow.com/ \
         https://veecredit.com/ https://staging.veecredit.com/ https://code.krushiflow.com/ https://code.veecredit.com/; do
  printf "%-40s %s\n" $u "$(curl -s -o /dev/null -w '%{http_code}' -m 15 $u)"; done   # 200, or 302 for the code editors
```

## Deploy

Deploy when the parent says it passes, or says "deploy".

1. **Run the tests first** (`testing.md`).
2. **Commit only the code and docs.** Never `data/`, `homeworks/`, `ebooks/`, `voice_log.txt`, `app/voice/`, `PLAN_*.html`, `*.apk`, `SWATI_NOTES.md`, `DOWNLOAD_NOTES.md` or the key file. `android/` is still uncommitted: ask first.
3. **Push and update:**
   ```sh
   git push -q origin main && ssh -i ~/.ssh/krushiflow_studio_setup_ed25519 -o IdentitiesOnly=yes root@187.127.163.210 'sh /srv/learn/deploy/update.sh'
   ```
   `update.sh` does `git pull --ff-only`, pip install, `chown -R learn:learn /srv/learn` and a restart, then prints `active` and the commit.
4. **Bring the new voice lines:** `PYTHONUTF8=1 python tools/voice_to_live.py --go` (`voice.md`).
5. **Check:** `curl -s -o /dev/null -w '%{http_code}' https://learn.krushiflow.com/login` gives 200. Tell the parent what to try.

An nginx change is not part of `update.sh`. Copy the file by hand, then `nginx -t`, then `systemctl reload nginx`, with a backup in `/root/`.

## The PC preview

- **Start:** `start.bat`, or `LEARN_HOST=0.0.0.0 LEARN_PORT=8000 LEARN_NO_BROWSER=1 python serve.py`.
- **On the PC:** http://localhost:8000.
- **Phones on the same Wi-Fi:** https://<PC IP>:8443 (a self-signed certificate; the phone warns once: Advanced, then Proceed). The http address redirects to the https one.
- **Its own data and voice:** it uses `data/` and `app/voice/`, so it does not share progress with the live site.
- **Before the parent tries it as Swati:** bring her live progress over (`progress-data.md`, "Showing her real stars on the PC preview"). Her copy on the PC gets old, and then it looks as if everything was wiped out.
- **It serves the files you are editing.** While the parent may be trying it, test an edit on the throwaway server first (`testing.md`).
