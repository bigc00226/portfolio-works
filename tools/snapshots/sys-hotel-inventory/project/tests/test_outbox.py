"""ワーカー：送信待ちを予約サイトへ送り、失敗したら少し待って再送する"""
import httpx
from conftest import stay

from app.booking import book
from app.db import SessionLocal
from app.worker import run_once


def test_worker_sends_and_retries():
    with SessionLocal() as db:
        book(db, "mihon", stay("2026-12-24", "2026-12-25"))
        db.commit()
    sent = []

    def flaky(row):  # たびサンプルは 503（一時的に受け付けない）
        if row.site == "tabisample":
            raise httpx.HTTPStatusError("503", request=httpx.Request("POST", "http://test"), response=httpx.Response(503))
        sent.append((row.site, row.room_type_code, row.day.isoformat(), row.available))
        return 200

    log = run_once(send=flaky)
    assert sent == [("mihon", "WA8", "2026-12-24", 5)]
    assert any("503 → 2 秒後に再送" in line for line in log)
    assert run_once(send=lambda row: 200) == []  # 再送は 2 秒たってから
