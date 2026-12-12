"""Slack の #data-alerts（Incoming Webhook）への通知"""
import json
import urllib.request

from .config import WEBHOOK_URL


def notify(title: str, lines: list[str]) -> None:
    text = f":warning: {title}\n" + "\n".join(f"• {l}" for l in lines)
    req = urllib.request.Request(WEBHOOK_URL, data=json.dumps({"text": text}).encode("utf-8"),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=10) as r:
        r.read()
    print(f"通知：#data-alerts に {len(lines)} 件")
