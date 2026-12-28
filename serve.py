"""Run Swati's Learning Adventure: python serve.py, then open the printed link.

Everyone logs in (username + PIN, or Guest). Create the parent's admin account first:
    python auth.py create-admin
VPS: runs behind Nginx with LEARN_HOST=127.0.0.1 LEARN_NO_BROWSER=1 (see deploy/).
"""
import base64
import datetime
import functools
import gzip
import http.cookies
import http.server
import io
import json
import os
import posixpath
import re
import shutil
import socket
import ssl
import subprocess
import sys
import threading
import time
import urllib.parse
import webbrowser

import accounts
import auth
import clips
import speech_check
import voice_maker
import voice_report

HOST = os.environ.get("LEARN_HOST", "0.0.0.0")
PORT = int(os.environ.get("LEARN_PORT", "8000"))
# At home a phone's browser lets the app use the microphone only on a secure (https) address: plain
# http works for localhost alone. So the home PC also opens an https door with a home-made
# certificate (the phone warns once: Advanced, then Proceed). 0 turns it off; the VPS never opens it.
HTTPS_PORT = int(os.environ.get("LEARN_HTTPS_PORT", "8443"))
ROOT = os.path.dirname(os.path.abspath(__file__))
ALLOWED = ("/app/",)
# The login page may show the font and the drawings before anyone signs in.
# Chrome asks for the install file and its icons without the login cookie: behind the login it gets the
# login page instead and says "This app cannot be installed". So these are open too, and hold no child's name.
PUBLIC = ("/app/fonts/", "/app/pictures/", "/app/manifest.webmanifest/", "/app/icon.svg/",
          "/app/icon-192.png/", "/app/icon-512.png/", "/app/icon-maskable-512.png/")
# The page loads the app's code from /app/v/<version>/..., which is /app/...: after an update the
# address is new, so phones fetch the new code at once instead of using an old saved copy.
VERSIONED = re.compile(r"^/app/v/[0-9a-z]+/")
KEEP = "private, max-age=31536000, immutable"   # these files never change under their address
OWN_NAME = re.compile(r"^/app/voice/\w+-\w+\.mp3$")


def app_version():
    """Changes whenever a file of the app changes (recordings do not count)."""
    latest = 0.0
    for folder, dirs, files in os.walk(os.path.join(ROOT, "app")):
        dirs[:] = [d for d in dirs if d != "voice"]
        for f in files:
            latest = max(latest, os.path.getmtime(os.path.join(folder, f)))
    return format(int(latest), "x")


ZIPPED = (".svg", ".js", ".css", ".json")


@functools.lru_cache(maxsize=600)
def zipped(path, changed):
    """A drawing or code file made small for the trip; kept until the file changes."""
    with open(path, "rb") as f:
        return gzip.compress(f.read(), 6)


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".mjs": "text/javascript",
        ".js": "text/javascript",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
        ".webp": "image/webp",
        ".woff2": "font/woff2",
    }

    def __init__(self, *args, **kwargs):
        self.user = None
        super().__init__(*args, directory=ROOT, **kwargs)

    # ---------- helpers ----------
    def _json(self, code, data, cookie=None):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(body)

    def _body(self, limit=3_000_000):
        length = int(self.headers.get("Content-Length", 0))
        if length > limit:
            raise ValueError("too big")
        return json.loads(self.rfile.read(length) or b"{}")

    def _path(self):
        return urllib.parse.urlparse(self.path).path

    def _unversion(self):
        """/app/v/<version>/x is /app/x."""
        m = VERSIONED.match(self.path)
        if m:
            self.path = "/app/" + self.path[m.end():]
        return bool(m)

    def end_headers(self):
        if getattr(self, "cache", None):
            self.send_header("Cache-Control", self.cache)
        super().end_headers()

    def send_error(self, *args, **kwargs):
        self.cache = "no-store"   # a file that is missing now (in the middle of an update) may be there a moment later
        super().send_error(*args, **kwargs)

    def _index(self):
        """The app's page, pointing at this version's code. Checked with the server on every visit."""
        v = app_version()
        with open(os.path.join(ROOT, "app", "index.html"), encoding="utf-8") as f:
            html = f.read()
        for attr in ('src="app.js"', 'href="style.css"', 'href="fonts/'):
            name, value = attr.split('="')
            html = html.replace(attr, f'{name}="v/{v}/{value}')
        html = html.replace("<head>", f'<head>\n  <meta name="app-version" content="{v}">', 1)
        self.cache = "no-cache"
        self._page(html)

    def send_head(self):
        """Drawings and code travel zipped, about three times smaller: the pictures of one story part are
        over 1 MB otherwise, slow on mobile data. "Has it changed?" questions are answered as before."""
        path = self.translate_path(self.path)
        if (not path.endswith(ZIPPED) or "gzip" not in self.headers.get("Accept-Encoding", "")
                or "If-Modified-Since" in self.headers or not os.path.isfile(path)):
            return super().send_head()
        changed = os.path.getmtime(path)
        body = zipped(path, changed)
        self.send_response(200)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Encoding", "gzip")
        self.send_header("Vary", "Accept-Encoding")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Last-Modified", self.date_time_string(changed))
        self.end_headers()
        return io.BytesIO(body)

    def _static_cache(self, versioned):
        # Code and drawings under their version address and recordings with a name of their own ("-" in it,
        # since 25 Dec 2026) never change, so they are kept for good. Older recordings keep the usual caching.
        # Everything else is checked with the server each time.
        path = self._path()
        if versioned or OWN_NAME.match(path):
            self.cache = KEEP
        elif not path.startswith("/app/voice/"):
            self.cache = "no-cache"

    def _shared(self, prefixes=ALLOWED):
        """Only files inside /app/ are served. The path is decoded and tidied first, the same way
        the file server does it, so tricks like /app/%2e%2e/data/... cannot reach other folders."""
        path = posixpath.normpath(urllib.parse.unquote(self._path()))
        return (path + "/").startswith(prefixes) and ".." not in path.split("/")

    def _query(self, name):
        return urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get(name, [""])[0]

    def _client_ip(self):
        # Behind Nginx on the VPS the real address comes in X-Real-IP; locally use the socket.
        if HOST == "127.0.0.1" and self.headers.get("X-Real-IP"):
            return self.headers["X-Real-IP"]
        return self.client_address[0]

    def _token(self):
        jar = http.cookies.SimpleCookie(self.headers.get("Cookie", ""))
        return jar[auth.COOKIE].value if auth.COOKIE in jar else None

    def _cookie(self, token, max_age):
        secure = "; Secure" if self.headers.get("X-Forwarded-Proto") == "https" else ""
        return f"{auth.COOKIE}={token}; Path=/; Max-Age={max_age}; HttpOnly; SameSite=Lax{secure}"

    def _signed_in(self):
        """Everything except the login page needs a logged-in player."""
        self.user = auth.session_user(self._token())
        if self.user:
            return True
        if self._path().startswith("/api/"):
            self._json(401, {"error": "login needed"})
        else:
            self.send_response(302)
            self.send_header("Location", "/login")
            self.end_headers()
        return False

    def _is_admin(self):
        return self.user and self.user["role"] == "admin"

    def _may_see(self, uid):
        """Players see only their own progress; the admin sees everyone's."""
        return self._is_admin() or (self.user and self.user["id"] == uid)

    def _page(self, html):
        body = html.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    # ---------- players, progress and the admin panel ----------
    def _api(self, method):
        parts = self._path().strip("/").split("/")[1:]   # after "api"
        try:
            if parts == ["me"] and method == "GET":
                return self._json(200, accounts.public(self.user))
            if parts[0] == "progress" and len(parts) == 2 and accounts.valid_id(parts[1]):
                if not self._may_see(parts[1]):
                    return self._json(403, {"error": "not yours"})
                if method == "GET":
                    return self._json(200, accounts.get_progress(parts[1]))
                if method == "PUT":
                    saves, joined = accounts.put_progress(parts[1], self._body())
                    return self._json(200, {"ok": True, "saves": saves, **({"joined": joined} if joined else {})})
            if parts == ["activity"] and method == "GET":
                who = self._query("who")
                if not self._is_admin():
                    return self._json(403, {"error": "parents only"})
                if not accounts.valid_id(who):
                    return self._json(400, {"error": "bad player"})
                day = datetime.date.fromisoformat(self._query("day"))
                return self._json(200, voice_report.summary(who, day))
            if parts[0] in ("users", "settings") and not self._is_admin():
                return self._json(403, {"error": "parents only"})
            if parts == ["users"]:
                if method == "GET":
                    return self._json(200, [accounts.public(u) for u in accounts.users()])
                if method == "POST":
                    d = self._body(10_000)
                    role = d.get("role", "child")
                    problem = accounts.secret_problem(role, str(d.get("secret", "")))
                    if role not in ("child", "admin") or problem:
                        return self._json(400, {"error": problem or "Unknown role"})
                    return self._json(200, accounts.create(d.get("id"), d.get("name"), d.get("avatar"), role, str(d["secret"])))
            if parts[0] == "users" and len(parts) == 2 and accounts.valid_id(parts[1]):
                target = accounts.get(parts[1])
                if not target:
                    return self._json(404, {"error": "no such player"})
                if method == "PUT":
                    d = self._body(10_000)
                    secret = str(d.get("secret") or "")
                    if secret:
                        problem = accounts.secret_problem(target["role"], secret)
                        if problem or target["role"] == "guest":
                            return self._json(400, {"error": problem or "Guest has no PIN"})
                    if d.get("disabled") and target["id"] == self.user["id"]:
                        return self._json(400, {"error": "You cannot switch off your own account"})
                    item = accounts.update(target["id"], d.get("name"), d.get("avatar"), d.get("disabled"), secret or None)
                    if secret or d.get("disabled"):
                        auth.end_sessions(target["id"])
                    return self._json(200, item)
                if method == "DELETE":
                    if target["id"] in (self.user["id"], "guest"):
                        return self._json(400, {"error": "This one cannot be deleted"})
                    auth.end_sessions(target["id"])
                    accounts.delete(target["id"])
                    return self._json(200, {"ok": True})
            if parts == ["settings"]:
                if method == "GET":
                    return self._json(200, {"guest": auth.guest_allowed()})
                if method == "PUT":
                    auth.set_guest(bool(self._body(1_000).get("guest")))
                    return self._json(200, {"guest": auth.guest_allowed()})
        except ValueError as e:
            return self._json(400, {"error": str(e) or "bad request"})
        return self._json(404, {"error": "not found"})

    # ---------- requests ----------
    def _to_https(self):
        """At home, a phone that opens the plain http address is sent on to the https door: on plain
        http its browser never lets the app use the microphone. The PC itself (localhost) stays on http,
        and calls from a page that is already open are left alone."""
        door = getattr(self.server, "https_door", None)
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
        if not door or host in ("", "localhost", "127.0.0.1", "[::1]") or self.path.startswith("/api/"):
            return False
        self.send_response(302)
        self.send_header("Location", f"https://{host}:{door}{self.path}")
        self.send_header("Content-Length", "0")
        self.end_headers()
        return True

    def do_GET(self):
        if self._to_https():
            return
        self.cache = None
        versioned = self._unversion()
        if self._path() == "/login":
            return self._page(auth.LOGIN_PAGE)
        if self._shared(PUBLIC):
            self._static_cache(versioned)
            return super().do_GET()
        if not self._signed_in():
            return
        if self._path().startswith("/api/tts"):
            # One sentence the app needs now. Guests only get sentences that are already recorded.
            text = self._query("text")
            name = voice_maker.recorded(text) if self.user["role"] == "guest" else voice_maker.speak_now(text)
            return self._json(200 if name else 504, {"file": name})
        if self._path().startswith("/api/clip/"):
            # A kept speaking clip, for the parent to listen to (admin only).
            if not self._is_admin():
                return self._json(403, {"error": "admin only"})
            cid = self._path().split("/")[3]
            data = clips.audio(cid)
            if data is None:
                return self._json(404, {"error": "gone"})
            note = clips.read(cid) or {}
            self.send_response(200)
            self.send_header("Content-Type", "audio/mpeg")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Clip-Mark", str(note.get("parent", "")))
            self.end_headers()
            self.wfile.write(data)
            return
        if self._path() == "/api/version":
            return self._json(200, {"v": app_version(), "saves": accounts.saves(self.user["id"])})
        if self._path().startswith("/api/"):
            return self._api("GET")
        if self.path in ("/", "/index.html"):
            self.send_response(302)
            self.send_header("Location", "/app/")
            self.end_headers()
            return
        # Only the app is shared, not notes, scripts, keys or data.
        if not self._shared():
            self.send_error(404)
            return
        if self._path() in ("/app/", "/app/index.html"):
            return self._index()
        self._static_cache(versioned)
        super().do_GET()

    def do_PUT(self):
        if self._signed_in():
            self._api("PUT")

    def do_DELETE(self):
        if self._signed_in():
            self._api("DELETE")

    def do_POST(self):
        if self._path() == "/api/login":
            try:
                d = self._body(2_000)
            except ValueError:
                return self._json(400, {"error": "bad request"})
            if d.get("guest"):
                token = auth.login_guest()
                if not token:
                    return self._json(403, {"error": "guest is off"})
            else:
                token = auth.login(d.get("username"), str(d.get("password", "")), self._client_ip())
                if token == "wait":
                    return self._json(429, {"error": "too many tries"})
                if not token:
                    return self._json(401, {"error": "wrong login"})
            return self._json(200, {"ok": True}, cookie=self._cookie(token, auth.YEAR))
        if not self._signed_in():
            return
        if self._path() == "/api/logout":
            auth.logout(self._token())
            return self._json(200, {"ok": True}, cookie=self._cookie("", 0))
        if self._path() == "/api/listen":
            # What she said in a short clip. The clip is kept 7 days for reviewing the listening
            # (clips.py), with what she was asked and what each listener heard. Not for guests.
            if self.user["role"] == "guest":
                return self._json(403, {"error": "not for guests"})
            if not speech_check.allowed(self.user["id"]):
                return self._json(429, {"error": "enough for today"})
            try:
                d = self._body(1_500_000)
                ask = d.get("ask") if isinstance(d.get("ask"), dict) else {}
                ask = {k: ask.get(k) for k in ("unit", "rid", "kind", "text", "keys", "label", "hindi") if ask.get(k) is not None}
                t0 = time.time()
                try:
                    result, mp3, heard_by = speech_check.transcribe(str(d.get("audio", "")), ask)
                except RuntimeError:
                    result, mp3, heard_by = None, speech_check.to_mp3(base64.b64decode(str(d.get("audio", "")))), []
                if mp3:
                    cid = clips.save(self.user["id"], mp3, {"ask": ask, "result": result, "ms": int((time.time() - t0) * 1000), "heard_by": list(heard_by)})
                    # Listeners that answer after the app moved on are added a few seconds later.
                    threading.Timer(9, lambda: clips.update(cid, heard_by=list(heard_by))).start()
                    if result is not None:
                        result["clip"] = cid
                if result is None:
                    return self._json(503, {"error": "cannot listen now"})
                return self._json(200, result)
            except ValueError:
                return self._json(400, {"error": "bad request"})
        if self._path() == "/api/listen/verdict":
            # What the app decided about a clip (right or not), for the review.
            try:
                d = self._body(5_000)
            except ValueError:
                return self._json(400, {"error": "bad request"})
            clips.update(str(d.get("clip", "")), who=self.user["id"],
                         verdict={"ok": bool(d.get("ok")), "heard": str(d.get("heard", ""))[:300], "try": d.get("try")})
            return self._json(200, {})
        if self._path().startswith("/api/clip/") and self._path().endswith("/mark"):
            # The parent listened: did Mithu hear it right? (admin only)
            if not self._is_admin():
                return self._json(403, {"error": "admin only"})
            cid = self._path().split("/")[3]
            try:
                d = self._body(1_000)
            except ValueError:
                return self._json(400, {"error": "bad request"})
            ok = clips.update(cid, parent="wrong" if d.get("wrong") else "right")
            return self._json(200 if ok else 404, {})
        if self._path() == "/api/log":
            # Voice diary from the app; the player is always the logged-in one.
            length = min(int(self.headers.get("Content-Length", 0)), 5_000)
            try:
                entry = dict(json.loads(self.rfile.read(length)))
            except (ValueError, TypeError):
                return self._json(400, {"error": "bad request"})
            entry["who"] = self.user["id"]
            log = os.path.join(ROOT, "voice_log.txt")
            if not os.path.exists(log) or os.path.getsize(log) < 2_000_000:
                with open(log, "a", encoding="utf-8") as f:
                    f.write(json.dumps(entry, ensure_ascii=False) + "\n")
            return self._json(200, {})
        if self._path() == "/api/voice-miss":
            # Sentences without a recording yet; guests cannot add any.
            if self.user["role"] == "guest":
                return self._json(200, {"queued": 0})
            try:
                length = min(int(self.headers.get("Content-Length", 0)), 50_000)
                data = json.loads(self.rfile.read(length))
                texts = [t for t in data.get("texts", [])[:200] if isinstance(t, str)]
                new = voice_maker.add_to_queue(texts, priority=bool(data.get("priority")))
            except (ValueError, AttributeError):
                return self._json(400, {"error": "bad request"})
            return self._json(200, {"queued": new})
        if self._path().startswith("/api/"):
            return self._api("POST")
        self.send_error(404)

    def do_HEAD(self):
        self.cache = None
        versioned = self._unversion()
        if not self._signed_in():
            return
        if not self._shared():
            self.send_error(404)
            return
        self._static_cache(versioned)
        super().do_HEAD()

    def log_message(self, *args):
        pass


def lan_ip():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"


class Server(http.server.ThreadingHTTPServer):
    # The app asks for many pictures at once; the default queue of 5 waiting connections refused some
    # (a missing Mithu picture).
    request_queue_size = 64

    def handle_error(self, request, client_address):
        # A browser that leaves a page drops its connections. That is not an error, and those messages hid the
        # real ones in the server's log.
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


def home_cert():
    """The home-made certificate for the https door: made with openssl the first time, kept in data/."""
    folder = os.path.join(ROOT, "data", "home_https")
    cert, key = os.path.join(folder, "cert.pem"), os.path.join(folder, "key.pem")
    if os.path.exists(cert) and os.path.exists(key):
        return cert, key
    git = (r"C:\Program Files\Git\mingw64\bin\openssl.exe", r"C:\Program Files\Git\usr\bin\openssl.exe")
    tool = shutil.which("openssl") or next((t for t in git if os.path.exists(t)), None)
    if not tool:
        return None
    os.makedirs(folder, exist_ok=True)
    names = f"DNS:localhost,IP:127.0.0.1,IP:{lan_ip()}"
    subprocess.run([tool, "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "825",
                    "-subj", "/CN=Swati Learning home PC", "-addext", f"subjectAltName={names}",
                    "-keyout", key, "-out", cert], check=True, capture_output=True)
    return cert, key


class HttpsServer(Server):
    """The same app behind https. Each connection is wrapped in its own worker thread, so one slow
    or refused handshake never holds up the others."""

    def __init__(self, address, handler, cert, key):
        super().__init__(address, handler)
        self.tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        self.tls.load_cert_chain(cert, key)

    def finish_request(self, request, client_address):
        request.settimeout(20)
        try:
            conn = self.tls.wrap_socket(request, server_side=True)
        except (ssl.SSLError, OSError):
            return   # the browser turned the home-made certificate down, or went away
        conn.settimeout(None)
        try:
            super().finish_request(conn, client_address)
        finally:
            conn.close()


if __name__ == "__main__":
    server = Server((HOST, PORT), Handler)
    secure = None
    if HOST != "127.0.0.1" and HTTPS_PORT:
        try:
            made = home_cert()
            if made:
                secure = HttpsServer((HOST, HTTPS_PORT), Handler, *made)
                threading.Thread(target=secure.serve_forever, daemon=True).start()
                server.https_door = HTTPS_PORT
        except (OSError, ssl.SSLError, subprocess.CalledProcessError) as e:
            print(f" (No https door for the phone's microphone: {e})")
    voice_maker.start()
    ready, waiting = voice_maker.counts()
    print("=" * 50)
    print(" Swati's Learning Adventure is running!")
    print(f" On this PC:        http://localhost:{PORT}/")
    if HOST != "127.0.0.1":
        print(f" On tablet / phone: http://{lan_ip()}:{PORT}/  (same Wi-Fi)")
        if secure:
            print(f" Phone + microphone: https://{lan_ip()}:{HTTPS_PORT}/  (warns once: Advanced, then Proceed)")
    if not auth.has_admin():
        print(" No admin yet: run  python auth.py create-admin")
    print(f" Gemini voice: {ready} sentences ready, {waiting} waiting (keep this window open to make more)")
    print(" Press Ctrl+C to stop.")
    print("=" * 50, flush=True)
    if not os.environ.get("LEARN_NO_BROWSER"):
        webbrowser.open(f"http://localhost:{PORT}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
