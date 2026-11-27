"""予約サイトの Webhook を 1 通送る（本文に署名をつけて、開発サーバーへ）

    python scripts/send_webhook.py samples/mihon_new.json
"""
import hashlib
import hmac
import json
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.config import SITES  # noqa: E402

event = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
body = json.dumps(event["payload"], ensure_ascii=False).encode()
signature = hmac.new(SITES[event["site"]]["secret"].encode(), body, hashlib.sha256).hexdigest()
r = httpx.post(
    f"http://localhost:4713/webhooks/{event['site']}",
    content=body,
    headers={"Content-Type": "application/json", "X-Signature": signature, "X-Event-Id": event["event_id"]},
)
print(r.status_code, json.dumps(r.json(), ensure_ascii=False))
