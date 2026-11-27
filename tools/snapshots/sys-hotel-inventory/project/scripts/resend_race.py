"""予約サイトの再送：同じイベントを 3 通、同時に送る（応答が遅いと、サイトは同じイベントを送り直す）

開発サーバー（uvicorn・4713 番）へ、本物の HTTP リクエストを 3 本同時に送る。

    python scripts/resend_race.py samples/mihon_new.json
"""
import hashlib
import hmac
import json
import sys
import threading
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.config import SITES  # noqa: E402

event = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
body = json.dumps(event["payload"], ensure_ascii=False).encode()
signature = hmac.new(SITES[event["site"]]["secret"].encode(), body, hashlib.sha256).hexdigest()
headers = {"Content-Type": "application/json", "X-Signature": signature, "X-Event-Id": event["event_id"]}
url = f"http://localhost:4713/webhooks/{event['site']}"

start = threading.Barrier(3)
results = [None] * 3


def send(i):
    start.wait()  # 3 通そろえて、同時に送る
    results[i] = httpx.post(url, content=body, headers=headers, timeout=10)


threads = [threading.Thread(target=send, args=(i,)) for i in range(3)]
for t in threads:
    t.start()
for t in threads:
    t.join()

for i, r in enumerate(results, 1):
    print(f"{i} 通目：{r.status_code} {json.dumps(r.json(), ensure_ascii=False)}")
made = [r.json()["booking"] for r in results if r.status_code == 201]
external_id = event["payload"]["booking"]["id"]
if len(made) == 1:
    print(f"予約は 1 件（予約 #{made[0]}）。ほかの 2 通は処理済みとして 200")
else:
    print(f"二重予約：同じ予約番号 {external_id} から予約が {len(made)} 件（#{'・#'.join(map(str, made))}）")
