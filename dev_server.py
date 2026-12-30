#!/usr/bin/env python3
"""
Zero-dependency local static HTTP server with Cache-Control: no-store
and SSE live reload (/__livereload) for H5 game development.
"""

import http.server
import os
import socketserver
import threading
import time

PORT = int(os.environ.get("PORT", "8765"))
ROOT = os.path.dirname(os.path.abspath(__file__))
WATCH_EXTS = {".html", ".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp"}

LIVE_RELOAD_SNIPPET = b"""
<script>
(function(){
  if (typeof EventSource === 'undefined') return;
  var es = new EventSource('/__livereload');
  es.onmessage = function(e) {
    if (e.data === 'reload') window.location.reload();
  };
})();
</script>
</body>
"""

version_lock = threading.Lock()
current_version = 0


def scan_mtime():
    latest = 0.0
    for dirpath, _, filenames in os.walk(ROOT):
        if "/." in dirpath:
            continue
        for fn in filenames:
            ext = os.path.splitext(fn)[1].lower()
            if ext in WATCH_EXTS:
                try:
                    m = os.path.getmtime(os.path.join(dirpath, fn))
                    if m > latest:
                        latest = m
                except OSError:
                    pass
    return latest


def watcher_loop():
    global current_version
    last_mtime = scan_mtime()
    while True:
        time.sleep(0.4)
        m = scan_mtime()
        if m > last_mtime:
            last_mtime = m
            with version_lock:
                current_version += 1


class LiveReloadHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        super().end_headers()

    def do_GET(self):
        if self.path.split("?")[0] == "/__livereload":
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            with version_lock:
                seen = current_version
            try:
                while True:
                    time.sleep(0.35)
                    with version_lock:
                        v = current_version
                    if v != seen:
                        seen = v
                        self.wfile.write(b"data: reload\n\n")
                        self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, OSError):
                return

        # Inject live reload script into HTML responses
        clean_path = self.path.split("?")[0]
        if clean_path in ("/", "/index.html"):
            target = os.path.join(ROOT, "index.html")
            if os.path.isfile(target):
                with open(target, "rb") as f:
                    body = f.read()
                if b"</body>" in body:
                    body = body.replace(b"</body>", LIVE_RELOAD_SNIPPET, 1)
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

        super().do_GET()

    def log_message(self, fmt, *args):
        pass


class ThreadedHTTPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    t = threading.Thread(target=watcher_loop, daemon=True)
    t.start()
    with ThreadedHTTPServer(("0.0.0.0", PORT), LiveReloadHandler) as httpd:
        print(f"Cocktail Atelier dev server running at http://localhost:{PORT}/", flush=True)
        httpd.serve_forever()
