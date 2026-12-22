"""Loopback only. Serve just the reviewed tree at GitHub's project path."""

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

SITE = Path(__file__).resolve().parent / "site"
PREFIX = "/nepal-cultural-commons/"


class Pages(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(SITE), **kwargs)

    def list_directory(self, path):
        self.send_error(404)

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def send_head(self):
        path = urlsplit(self.path).path
        if path in ("/", PREFIX[:-1]):
            self.send_response(302)
            self.send_header("Location", PREFIX)
            self.end_headers()
            return None
        if not path.startswith(PREFIX):
            self.send_error(404)
            return None
        self.path = self.path[len(PREFIX) - 1 :]
        return super().send_head()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", default=8137, type=int)
    port = parser.parse_args().port
    server = ThreadingHTTPServer(("127.0.0.1", port), Pages)
    print(f"Serving http://127.0.0.1:{port}{PREFIX}", flush=True)
    server.serve_forever()
