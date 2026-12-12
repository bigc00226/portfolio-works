"""ログ：ローカルは読みやすい形、Cloud Run では 1 行 1 件の JSON（Cloud Logging が severity を読む）"""
import json
import logging
import os
import sys


class JsonFormatter(logging.Formatter):
    def format(self, r):
        d = {"severity": r.levelname, "message": r.getMessage(), "logger": r.name}
        if r.exc_info:
            d["message"] += "\n" + self.formatException(r.exc_info)
        return json.dumps(d, ensure_ascii=False)


def setup():
    h = logging.StreamHandler(sys.stdout)
    if os.environ.get("CLOUD_RUN_JOB"):
        h.setFormatter(JsonFormatter())
    else:
        h.setFormatter(logging.Formatter("%(asctime)s %(levelname)-5s %(message)s", "%H:%M:%S"))
    log = logging.getLogger("etl")
    log.setLevel(logging.INFO)
    log.handlers = [h]
    log.propagate = False
