"""Capture only (not part of the project): runs a server of the project in its working folder and stops it the way
Ctrl+C does (uvicorn's own graceful shutdown) when the capture creates the stop file — a process started by Node without
a console cannot receive a real Ctrl+C on Windows. As tools/snapshots/ai-nurse-roster/serve.py.

    <venv>/python.exe serve_stop.py llm <stop file>     like `python scripts/serve_llm.py` (the model, 127.0.0.1:4832)
    <venv>/python.exe serve_stop.py api <stop file>     like `uvicorn app.main:app --port 4831`
"""
import os
import runpy
import sys
import threading
import time

import uvicorn

sys.path.insert(0, os.getcwd())  # like the commands (the working folder)
if sys.argv[1] == "llm":
    app = runpy.run_path(os.path.join("scripts", "serve_llm.py"), run_name="serve_llm")["app"]  # memory check, the model
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=4832))
else:
    server = uvicorn.Server(uvicorn.Config("app.main:app", host="127.0.0.1", port=4831, use_colors=True))


def stop_when_asked(path):
    while not os.path.exists(path):
        time.sleep(0.2)
    server.should_exit = True


threading.Thread(target=stop_when_asked, args=(sys.argv[2],), daemon=True).start()
server.run()
