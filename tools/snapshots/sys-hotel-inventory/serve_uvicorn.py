"""For capture.js only (not part of the project): runs uvicorn as `uvicorn app.main:app --port 4713` does (colours on),
in the working folder, and shuts it down gracefully — what Ctrl+C does — when a line "stop" arrives on stdin.

uvicorn's own Ctrl+C / --reload restart cannot be used from a process without a console on Windows (its reloader stops
the server with CTRL_C_EVENT), so the capture starts and stops the server through uvicorn's Server object instead.
Every line printed is uvicorn's own log output.
"""
import os
import sys
import threading

sys.path.insert(0, os.getcwd())  # like the uvicorn command's --app-dir "."

import uvicorn  # noqa: E402

server = uvicorn.Server(uvicorn.Config("app.main:app", port=4713, use_colors=True))


def watch_stdin():
    for line in sys.stdin:
        if line.strip() == "stop":
            server.should_exit = True
            return


threading.Thread(target=watch_stdin, daemon=True).start()
server.run()
