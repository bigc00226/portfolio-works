"""予約サイト（架空：みほんトラベル・たびサンプル）の残室の受け口。開発用のモック（4716 番）

    python scripts/mock_sites.py                     # すべて受け付ける
    python scripts/mock_sites.py --flaky tabisample  # そのサイトは最初の 2 回 503 を返す
"""
import hashlib
import hmac
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.config import SITES  # noqa: E402

FLAKY = {sys.argv[sys.argv.index("--flaky") + 1]: 2} if "--flaky" in sys.argv else {}


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        site = self.path.strip("/").split("/")[0]
        body = self.rfile.read(int(self.headers["Content-Length"]))
        name = SITES[site]["name"]
        if FLAKY.get(site):
            FLAKY[site] -= 1
            print(f"[{name}] 503 を返す（メンテナンス中のつもり）", flush=True)
            self.send_response(503)
            self.end_headers()
            return
        expected = hmac.new(SITES[site]["secret"].encode(), body, hashlib.sha256).hexdigest()
        ok = hmac.compare_digest(expected, self.headers.get("X-Signature", ""))
        d = json.loads(body)
        print(f"[{name}] 残室を受信：{d['room_type']} {d['date']} 残 {d['available']}（署名 {'OK' if ok else 'NG'}）", flush=True)
        self.send_response(200 if ok else 401)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"ok": true}')

    def log_message(self, *args):
        pass


print("予約サイトのモック：http://127.0.0.1:4716/<サイト>/inventory", flush=True)
ThreadingHTTPServer(("127.0.0.1", 4716), Handler).serve_forever()
