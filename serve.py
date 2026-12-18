#!/usr/bin/env python3
"""Tiny static server for WorkRadar: `python3 serve.py` (default port 5173).

Python's stock `http.server` listens with a backlog of 5, and a browser loading ~15 ES modules
at once can overflow it, so some modules intermittently fail to load. This one is threaded,
keeps connections alive and has a generous backlog.
"""
import functools, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"          # keep-alive: far fewer connections
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")   # always show the latest edits
        super().end_headers()
    def log_message(self, *a):
        pass

class Server(ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
    print(f"WorkRadar running at http://localhost:{port}  (Ctrl+C to stop)")
    Server(("", port), functools.partial(Handler, directory=".")).serve_forever()
