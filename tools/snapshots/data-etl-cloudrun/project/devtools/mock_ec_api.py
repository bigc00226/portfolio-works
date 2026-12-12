"""開発用：EC 基盤の受注 API のモック（http://localhost:4791）。架空の受注を、決まった乱数の種から日ごとに作る

  python devtools/mock_ec_api.py
GET /v1/orders?updated_from=…&updated_to=…&limit=100&cursor=… → {"orders": […], "total": N, "next_cursor": "…" | null}
"""
import datetime as dt
import json
import random
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
from zoneinfo import ZoneInfo

JST = ZoneInfo("Asia/Tokyo")
STATUSES = ["PAID", "PAID", "SHIPPED", "SHIPPED", "DELIVERED", "CANCELLED"]


def orders_updated_on(day: dt.date) -> list[dict]:
    r = random.Random(day.toordinal())
    n = 1180 + r.randint(0, 140)
    out = []
    for i in range(n):
        upd = dt.datetime.combine(day, dt.time(), JST) + dt.timedelta(seconds=r.randint(0, 86399))
        ordered = upd - dt.timedelta(hours=r.choice([0, 0, 0, 2, 20, 30, 50]), minutes=r.randint(0, 59))
        out.append({
            "order_id": 2_600_000 + day.toordinal() % 1000 * 2000 + i,
            "member_id": r.randint(10001, 68000) if r.random() < 0.7 else None,
            "status": r.choice(STATUSES),
            "total_amount": r.choice([990, 1320, 2200, 3850, 4950, 6600, 12800]) * r.randint(1, 3),
            "ordered_at": ordered.isoformat(),
            "updated_at": upd.isoformat(),
        })
    out.sort(key=lambda o: (o["updated_at"], o["order_id"]))
    return out


class H(BaseHTTPRequestHandler):
    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if u.path != "/v1/orders":
            return self._send(404, {"error": "not found"})
        frm = dt.datetime.fromisoformat(q["updated_from"])
        rows = orders_updated_on(frm.astimezone(JST).date())
        limit, start = int(q.get("limit", 100)), int(q.get("cursor") or 0)
        page = rows[start:start + limit]
        nxt = str(start + limit) if start + limit < len(rows) else None
        self._send(200, {"orders": page, "total": len(rows), "next_cursor": nxt})

    def _send(self, code, body):
        b = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def log_message(self, fmt, *args):
        cursor = parse_qs(urlparse(self.path).query).get('cursor', ['-'])[0]
        print(f"{time.strftime('%H:%M:%S')} {self.command} {self.path.split('?')[0]} cursor={cursor} → {args[1]}", flush=True)


if __name__ == "__main__":
    print("EC 基盤 API のモック：http://localhost:4791/v1/orders", flush=True)
    ThreadingHTTPServer(("127.0.0.1", 4791), H).serve_forever()
