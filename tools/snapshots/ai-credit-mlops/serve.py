"""Capture only (not part of the project): runs the API like `uvicorn app.main:app --port <port>` in the working folder,
and stops it the way Ctrl+C does (uvicorn's own graceful shutdown) when the capture creates the stop file — a process
started by Node without a console cannot receive a real Ctrl+C on Windows (and a thread blocked on reading stdin would
block the server's own I/O there). As tools/snapshots/ai-nurse-roster/serve.py.

    <venv>/python.exe serve.py 4831 <stop file>        (cwd = the project's working folder)
"""
import os
import sys
import threading
import time

import uvicorn

sys.path.insert(0, os.getcwd())  # like the uvicorn command (--app-dir .)
server = uvicorn.Server(uvicorn.Config("app.main:app", host="127.0.0.1", port=int(sys.argv[1]), use_colors=True))


def stop_when_asked(path):
    while not os.path.exists(path):
        time.sleep(0.2)
    server.should_exit = True


threading.Thread(target=stop_when_asked, args=(sys.argv[2],), daemon=True).start()
server.run()
