"""Run Swati's Learning Adventure: python serve.py, then open the printed link.

Home PC: open to the home Wi-Fi, no login (unless a family password is set with auth.py).
VPS: run behind Nginx with LEARN_HOST=127.0.0.1 LEARN_NO_BROWSER=1 and a family password set.
"""
import datetime
import http.cookies
import http.server
import json
import os
import socket
import urllib.parse
import webbrowser

import accounts
import auth
import voice_maker
import voice_report

HOST = os.environ.get("LEARN_HOST", "0.0.0.0")
PORT = int(os.environ.get("LEARN_PORT", "8000"))
ROOT = os.path.dirname(os.path.abspath(__file__))
ALLOWED = ("/app/",)


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".mjs": "text/javascript",
        ".js": "text/javascript",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    # ---------- helpers ----------
    def _json(self, code, data, cookie=None):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(body)

    def _body(self, limit=3_000_000):
        length = int(self.headers.get("Content-Length", 0))
        if length > limit:
            raise ValueError("too big")
        return json.loads(self.rfile.read(length) or b"{}")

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

    def _allowed(self):
        """With a family password set, everything except the login page needs a logged-in device."""
        if not auth.enabled() or auth.valid(self._token()):
            return True
        path = self.path.split("?")[0]
        if path in ("/login", "/api/login"):
            return True
        if path.startswith("/api/"):
            self._json(401, {"error": "login needed"})
        else:
            self.send_response(302)
            self.send_header("Location", "/login")
            self.end_headers()
        return False

    def _page(self, html):
        body = html.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _accounts(self, method):
        """/api/profiles and /api/progress/<id>: family profiles and their saved progress."""
        parts = self.path.split("?")[0].strip("/").split("/")
        try:
            if parts[1] == "profiles" and len(parts) == 2:
                if method == "GET":
                    return self._json(200, accounts.profiles())
                if method == "POST":
                    data = self._body(10_000)
                    return self._json(200, accounts.create(data.get("name"), data.get("avatar")))
            if parts[1] == "profiles" and len(parts) == 3 and method == "PUT" and accounts.valid_id(parts[2]):
                data = self._body(10_000)
                item = accounts.update(parts[2], data.get("name"), data.get("avatar"))
                return self._json(200 if item else 404, item or {})
            if parts[1] == "progress" and len(parts) == 3 and accounts.valid_id(parts[2]):
                if method == "GET":
                    return self._json(200, accounts.get_progress(parts[2]))
                if method == "PUT":
                    accounts.put_progress(parts[2], self._body())
                    return self._json(200, {"ok": True})
        except ValueError:
            return self._json(400, {"error": "bad request"})
        return self._json(404, {"error": "not found"})

    # ---------- requests ----------
    def do_PUT(self):
        if not self._allowed():
            return
        if self.path.startswith(("/api/profiles", "/api/progress")):
            return self._accounts("PUT")
        self.send_error(404)

    def do_GET(self):
        if self.path.split("?")[0] == "/login":
            return self._page(auth.LOGIN_PAGE)
        if not self._allowed():
            return
        if self.path.startswith(("/api/profiles", "/api/progress")):
            return self._accounts("GET")
        if self.path.startswith("/api/activity?"):
            # One child's day for the parent page: /api/activity?who=swati&day=2026-12-20
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            who = q.get("who", [""])[0]
            try:
                day = datetime.date.fromisoformat(q.get("day", [""])[0])
            except ValueError:
                return self._json(400, {"error": "bad day"})
            if not accounts.valid_id(who):
                return self._json(400, {"error": "bad player"})
            return self._json(200, voice_report.summary(who, day))
        if self.path.startswith("/api/tts?"):
            # One sentence the app needs now: recorded file name, made live if needed.
            text = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get("text", [""])[0]
            name = voice_maker.speak_now(text)
            self._json(200 if name else 504, {"file": name})
            return
        if self.path in ("/", "/index.html"):
            self.send_response(302)
            self.send_header("Location", "/app/")
            self.end_headers()
            return
        # Only the app is shared, not notes, scripts, keys or data.
        if not self.path.startswith(ALLOWED):
            self.send_error(404)
            return
        super().do_GET()

    def do_POST(self):
        if self.path == "/api/login":
            try:
                password = str(self._body(2_000).get("password", ""))
            except ValueError:
                return self._json(400, {"error": "bad request"})
            token = auth.login(password, self._client_ip())
            if token == "wait":
                return self._json(429, {"error": "too many tries"})
            if not token:
                return self._json(401, {"error": "wrong password"})
            return self._json(200, {"ok": True}, cookie=self._cookie(token, auth.YEAR))
        if not self._allowed():
            return
        if self.path == "/api/logout":
            auth.logout(self._token())
            return self._json(200, {"ok": True}, cookie=self._cookie("", 0))
        if self.path.startswith("/api/profiles"):
            return self._accounts("POST")
        if self.path == "/api/log":
            # Voice diary from the app (what played, what failed), for fixing voice problems.
            length = min(int(self.headers.get("Content-Length", 0)), 5_000)
            line = self.rfile.read(length).decode("utf-8", "replace").replace("\n", " ")
            log = os.path.join(ROOT, "voice_log.txt")
            if not os.path.exists(log) or os.path.getsize(log) < 2_000_000:
                with open(log, "a", encoding="utf-8") as f:
                    f.write(line + "\n")
            self._json(200, {})
            return
        # The app reports sentences that have no Gemini recording yet.
        if self.path != "/api/voice-miss":
            self.send_error(404)
            return
        try:
            length = min(int(self.headers.get("Content-Length", 0)), 50_000)
            data = json.loads(self.rfile.read(length))
            texts = [t for t in data.get("texts", [])[:200] if isinstance(t, str)]
            new = voice_maker.add_to_queue(texts, priority=bool(data.get("priority")))
        except (ValueError, AttributeError):
            self.send_error(400)
            return
        self._json(200, {"queued": new})

    def do_HEAD(self):
        if not self._allowed():
            return
        if not self.path.startswith(ALLOWED):
            self.send_error(404)
            return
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


if __name__ == "__main__":
    server = http.server.ThreadingHTTPServer((HOST, PORT), Handler)
    voice_maker.start()
    ready, waiting = voice_maker.counts()
    print("=" * 50)
    print(" Swati's Learning Adventure is running!")
    print(f" On this PC:        http://localhost:{PORT}/")
    if HOST != "127.0.0.1":
        print(f" On tablet / phone: http://{lan_ip()}:{PORT}/  (same Wi-Fi)")
    print(f" Family password: {'on' if auth.enabled() else 'off'}")
    print(f" Gemini voice: {ready} sentences ready, {waiting} waiting (keep this window open to make more)")
    print(" Press Ctrl+C to stop.")
    print("=" * 50, flush=True)
    if not os.environ.get("LEARN_NO_BROWSER"):
        webbrowser.open(f"http://localhost:{PORT}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
