"""中央館の自動返却機 3 台から、同じ本の 3 冊を同時に返却する。

開発サーバー（runserver・4710 番）へ、本物の HTTP リクエストを 3 本同時に送る。

    python scripts/race_returns.py
"""
import json
import threading
import urllib.request
from collections import Counter

URL = "http://localhost:4710/api/returns"
TOKEN = "dev-counter-token"
BARCODES = ["1000101", "1000102", "1000103"]  # 『星降る町の時計師』の 3 冊（貸出中）

start = threading.Barrier(len(BARCODES))
results = {}


def send(barcode):
    req = urllib.request.Request(
        URL,
        data=json.dumps({"barcode": barcode, "branch": "CEN"}).encode(),
        headers={"Content-Type": "application/json", "Authorization": f"Token {TOKEN}"},
    )
    start.wait()  # 3 台そろってから、同時に送る
    with urllib.request.urlopen(req) as res:
        results[barcode] = json.load(res)


threads = [threading.Thread(target=send, args=(b,)) for b in BARCODES]
for t in threads:
    t.start()
for t in threads:
    t.join()

for b in BARCODES:
    r = results[b]
    if r["reservation"] is None:
        print(f"{b} → 予約なし")
    elif r["hold_until"]:
        print(f"{b} → 予約 #{r['reservation']}：{r['pickup']}で取り置き（期限 {r['hold_until']}）")
    else:
        print(f"{b} → 予約 #{r['reservation']}：{r['pickup']}へ回送")

count = Counter(r["reservation"] for r in results.values() if r["reservation"])
twice = [f"#{k}" for k, n in count.items() if n > 1]
if twice:
    print(f"二重の割り当て：予約 {'・'.join(twice)} に {max(count.values())} 冊")
else:
    print(f"重複なし：{len(BARCODES)} 冊が {len(count)} 件の予約に 1 冊ずつ")
