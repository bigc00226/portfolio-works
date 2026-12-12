"""fms_local — FileMaker Data API の開発用の代わり（自作。FileMaker Server ではありません）。

本物の FileMaker Server は社内にあり、開発の PC からは使わない。Claris の公開している Data API ガイドのとおりに、
このプロジェクトが使う部分だけを用意する：

  POST   /fmi/data/vLatest/databases/{db}/sessions               ログイン（Basic 認証 → トークン）
  DELETE /fmi/data/vLatest/databases/{db}/sessions/{token}       ログアウト
  GET    /fmi/data/vLatest/databases/{db}/layouts/{layout}/records            レコードの範囲
         ?_offset=1&_limit=100&_offset.{ポータル}=1&_limit.{ポータル}=50&dateformats=0
  GET    /fmi/data/vLatest/databases/{db}/layouts/{layout}/records/{recordId}  1 件
  POST   /fmi/data/vLatest/databases/{db}/layouts/{layout}/_find             検索（{"query": [{"見積番号": "==…"}]}）

ガイドに書かれている決まり：レコードの _limit の既定は 100、ポータルの行は既定で 50 行まで。dateformats は
0＝US（既定・MM/DD/YYYY）、1＝ファイルのロケール、2＝ISO 8601。トークンは最後に使ってから 15 分で切れ、切れた
トークンは 952「Invalid FileMaker Data API token (*)」。応答は {"response": …, "messages": [{"code", "message"}]}。

  python tools/fms_local.py [--port 4794] [--data data/fms/mihon_houjin.json]

時計：data/fms/now.txt があれば、その時刻から進む（開発用。トークンの期限を確かめるため）。
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import json
import re
import secrets
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlsplit

TTL = dt.timedelta(minutes=15)
OK = ("0", "OK")
ERR = {
    "952": (401, "Invalid FileMaker Data API token (*)"),
    "212": (401, "Invalid user account and/or password; please try again"),
    "105": (500, "Layout is missing"),
    "401": (500, "No records match the request"),
    "101": (500, "Record is missing"),
    "960": (400, "Parameter is invalid (*)"),
}


class FileClock:
    """data/fms/now.txt の時刻（書いた時点の時刻）から、実際の経過時間だけ進む時計。ファイルがなければ今の時刻"""

    def __init__(self, path: Path):
        self.path = path

    def __call__(self) -> dt.datetime:
        if self.path.exists():
            base = dt.datetime.fromisoformat(self.path.read_text(encoding="utf-8").strip())
            return base + dt.timedelta(seconds=time.time() - self.path.stat().st_mtime)
        return dt.datetime.now()


class FileMakerStandIn:
    def __init__(self, data_path, clock=None, log=print):
        self.data = json.loads(Path(data_path).read_text(encoding="utf-8"))
        self.db = self.data["database"]
        self.clock = clock or dt.datetime.now
        self.log = log
        self.sessions: dict[str, dt.datetime] = {}
        self.lock = threading.Lock()
        self._calc()

    # ---------------------------------------------------------------- data
    def _calc(self):
        t = self.data["tables"]
        for r in t["見積明細"]:
            r["金額"] = r["数量"] * r["単価"]
        self.lines_by_quote: dict[str, list] = {}
        for r in t["見積明細"]:
            self.lines_by_quote.setdefault(r["見積番号"], []).append(r)
        for q in t["見積"]:
            q["合計金額"] = sum(l["金額"] for l in self.lines_by_quote.get(q["見積番号"], []))
        self.dates = {(tbl, f) for tbl, fs in self.data.get("dates", {}).items() for f in fs}

    def _value(self, table, field, v, fmt):
        if (table, field) in self.dates and v:
            d = dt.date.fromisoformat(v)
            return d.strftime("%m/%d/%Y") if fmt == 0 else d.strftime("%Y/%m/%d") if fmt == 1 else d.isoformat()
        return v

    def _record(self, layout, rec, rid, q, fmt):
        L = self.data["layouts"][layout]
        out = {"fieldData": {f: self._value(L["table"], f, rec.get(f, ""), fmt) for f in L["fields"]}, "portalData": {}}
        info = []
        for name, p in L.get("portals", {}).items():
            rows = self.lines_by_quote.get(rec[p["key"]], [])
            off = int(q.get(f"_offset.{name}", 1))
            lim = int(q.get(f"_limit.{name}", 50))  # ポータルの行は既定で 50 行まで
            part = rows[off - 1: off - 1 + lim]
            out["portalData"][name] = [
                {"recordId": str(self.line_ids[r["明細ID"]]), **{f"{p['table']}::{f}": self._value(p["table"], f, r.get(f, ""), fmt) for f in p["fields"]}, "modId": "0"}
                for r in part]
            info.append({"portalObjectName": name, "database": self.db, "table": p["table"], "foundCount": len(rows), "returnedCount": len(part)})
        out["recordId"] = str(rid)
        out["modId"] = "0"
        if info:
            out["portalDataInfo"] = info
        return out

    @property
    def line_ids(self):
        if not hasattr(self, "_line_ids"):
            self._line_ids = {r["明細ID"]: i for i, r in enumerate(self.data["tables"]["見積明細"], 1)}
        return self._line_ids

    # ---------------------------------------------------------------- sessions
    def _auth(self, headers) -> str | None:
        """Bearer のトークンが有効なら、使った時刻を今にする（15 分の数え直し）。無効なら None"""
        m = re.match(r"Bearer\s+(\S+)", headers.get("Authorization", ""))
        now = self.clock()
        with self.lock:
            tok = m and m.group(1)
            last = self.sessions.get(tok) if tok else None
            if last is None or now - last > TTL:
                self.sessions.pop(tok, None)
                return None
            self.sessions[tok] = now
            return tok

    def open_sessions(self) -> int:
        now = self.clock()
        return sum(1 for t in self.sessions.values() if now - t <= TTL)

    # ---------------------------------------------------------------- requests
    def handle(self, method: str, url: str, headers, body: dict | None = None) -> tuple[int, dict, dict, str]:
        """(HTTP の状態, 応答, 応答のヘッダ, ログに足す文)"""
        body = body or {}
        u = urlsplit(url)
        path = unquote(u.path)
        q = dict(parse_qsl(u.query))
        m = re.fullmatch(r"/fmi/data/(v1|v2|vLatest)/databases/([^/]+)(/.*)", path)
        if not m or m.group(2) != self.db:
            return 404, {"messages": [{"code": "802", "message": "Unable to open file"}], "response": {}}, {}, ""
        rest = m.group(3)
        if method == "POST" and rest == "/sessions":
            user, pw = self._basic(headers)
            if self.data["accounts"].get(user) != pw:
                return self._err("212")
            tok = secrets.token_hex(26)
            with self.lock:
                self.sessions[tok] = self.clock()
            return 200, {"response": {"token": tok}, "messages": [{"code": "0", "message": "OK"}]}, {"X-FM-Data-Access-Token": tok}, f"トークン {tok[:6]}…"
        mm = re.fullmatch(r"/sessions/([0-9a-f]+)", rest)
        if method == "DELETE" and mm:
            with self.lock:
                self.sessions.pop(mm.group(1), None)
            return 200, {"response": {}, "messages": [{"code": "0", "message": "OK"}]}, {}, ""
        tok = self._auth(headers)
        if not tok:
            return self._err("952")
        mm = re.fullmatch(r"/layouts/([^/]+)/_find", rest)
        if method == "POST" and mm:  # 検索：{"query": [{"フィールド": "==値"}], "dateformats": 0}（== は完全一致）
            layout = mm.group(1)
            if layout not in self.data["layouts"]:
                return self._err("105")
            L = self.data["layouts"][layout]
            rows = self.data["tables"][L["table"]]
            fmt = int(body.get("dateformats", 0))
            hit = [(i, r) for i, r in enumerate(rows, 1)
                   if any(all(str(r.get(f, "")) == v[2:] if v.startswith("==") else str(r.get(f, "")).startswith(v) for f, v in q.items())
                          for q in body.get("query", []))]
            if not hit:
                return self._err("401")
            data = [self._record(layout, r, i, {k.replace("limit.", "_limit.").replace("offset.", "_offset."): v for k, v in body.items()}, fmt) for i, r in hit]
            info = {"database": self.db, "layout": layout, "table": L["table"], "totalRecordCount": len(rows), "foundCount": len(hit), "returnedCount": len(data)}
            return 200, {"response": {"dataInfo": info, "data": data}, "messages": [{"code": "0", "message": "OK"}]}, {}, f"{len(data):,} 件"
        mm = re.fullmatch(r"/layouts/([^/]+)/records(?:/(\d+))?", rest)
        if method == "GET" and mm:
            layout = mm.group(1)
            if layout not in self.data["layouts"]:
                return self._err("105")
            L = self.data["layouts"][layout]
            rows = self.data["tables"][L["table"]]
            try:
                fmt = int(q.get("dateformats", 0))
                if fmt not in (0, 1, 2):
                    raise ValueError
            except ValueError:
                return self._err("960")
            info = {"database": self.db, "layout": layout, "table": L["table"], "totalRecordCount": len(rows)}
            if mm.group(2):
                rid = int(mm.group(2))
                if not 1 <= rid <= len(rows):
                    return self._err("101")
                data = [self._record(layout, rows[rid - 1], rid, q, fmt)]
                info.update(foundCount=1, returnedCount=1)
            else:
                off, lim = int(q.get("_offset", 1)), int(q.get("_limit", 100))  # レコードの _limit の既定は 100
                data = [self._record(layout, r, i, q, fmt) for i, r in enumerate(rows[off - 1: off - 1 + lim], off)]
                info.update(foundCount=len(rows), returnedCount=len(data))
            return 200, {"response": {"dataInfo": info, "data": data}, "messages": [{"code": "0", "message": "OK"}]}, {}, f"{len(data):,} 件"
        return 404, {"messages": [{"code": "3", "message": "Command is unavailable (for example, wrong menu item, wrong REST API URL)"}], "response": {}}, {}, ""

    @staticmethod
    def _basic(headers):
        m = re.match(r"Basic\s+(\S+)", headers.get("Authorization", ""))
        if not m:
            return None, None
        user, _, pw = base64.b64decode(m.group(1)).decode("utf-8").partition(":")
        return user, pw

    @staticmethod
    def _err(code):
        status, msg = ERR[code]
        return status, {"messages": [{"code": code, "message": msg}], "response": {}}, {}, ""


def serve(app: FileMakerStandIn, port: int = 4794) -> ThreadingHTTPServer:
    class H(BaseHTTPRequestHandler):
        def _go(self):
            n = int(self.headers.get("Content-Length") or 0)
            raw_in = self.rfile.read(n) if n else b""
            try:
                req = json.loads(raw_in) if raw_in else {}
            except ValueError:
                req = {}
            status, body, extra, note = app.handle(self.command, self.path, self.headers, req)
            raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            for k, v in extra.items():
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(raw)
            msg = body["messages"][0]
            path = unquote(urlsplit(self.path).path).split(f"/databases/{app.db}", 1)[-1]
            qs = unquote(urlsplit(self.path).query)
            path = re.sub(r"/sessions/([0-9a-f]{6})[0-9a-f]+", r"/sessions/\1…", path)
            app.log(f"{app.clock():%H:%M:%S}  {self.command:<6} {path}{'?' + qs if qs else ''}  {status}  {msg['code']} {msg['message']}" + (f"  {note}" if note else ""))

        do_GET = do_POST = do_DELETE = _go

        def log_message(self, *a):  # 標準のアクセスログは使わない
            pass

    class Server(ThreadingHTTPServer):
        allow_reuse_address = False  # Windows では、同じポートに 2 つ目が起動できてしまうため
        daemon_threads = True

    srv = Server(("127.0.0.1", port), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=4794)
    ap.add_argument("--data", default="data/fms/mihon_houjin.json")
    a = ap.parse_args()
    data = Path(a.data)
    app = FileMakerStandIn(data, clock=FileClock(data.parent / "now.txt"), log=lambda s: print(s, flush=True))
    serve(app, a.port)
    t = app.data["tables"]
    print(f"FileMaker Data API の開発用の代わり：http://127.0.0.1:{a.port}/fmi/data/vLatest/databases/{app.db}/", flush=True)
    print(f"  レイアウト {'・'.join(app.data['layouts'])}（取引先 {len(t['取引先']):,}・見積 {len(t['見積']):,}・見積明細 {len(t['見積明細']):,} 件）", flush=True)
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
