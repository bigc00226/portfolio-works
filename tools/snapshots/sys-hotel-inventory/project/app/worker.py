"""outbox のワーカー：送信待ちの残室数を予約サイトへ送る（失敗したら少し待って再送）

    python -m app.worker
"""
import hashlib
import hmac
import json
import time
from datetime import UTC, datetime, timedelta

import httpx
from sqlalchemy import select

from .config import SITES
from .db import SessionLocal
from .models import Outbox


def push(row: Outbox) -> int:
    """1 件を予約サイトへ（本文に署名）"""
    body = json.dumps({"room_type": row.room_type_code, "date": row.day.isoformat(), "available": row.available}).encode()
    signature = hmac.new(SITES[row.site]["secret"].encode(), body, hashlib.sha256).hexdigest()
    r = httpx.post(SITES[row.site]["push_url"], content=body, headers={"Content-Type": "application/json", "X-Signature": signature}, timeout=5)
    r.raise_for_status()
    return r.status_code


def run_once(send=push) -> list[str]:
    """送信待ちを古い順に送る。ほかのワーカーが持っている行は飛ばす（SKIP LOCKED）"""
    log = []
    with SessionLocal() as db:
        rows = db.scalars(
            select(Outbox)
            .where(Outbox.sent_at.is_(None), Outbox.next_try_at <= datetime.now(UTC))
            .order_by(Outbox.id)
            .limit(50)
            .with_for_update(skip_locked=True)
        ).all()
        for row in rows:
            what = f"{SITES[row.site]['name']} {row.room_type_code} {row.day:%m/%d} 残 {row.available}"
            try:
                code = send(row)
                row.sent_at = datetime.now(UTC)
                log.append(f"→ {what} … {code}")
            except httpx.HTTPError as e:
                row.attempts += 1
                row.last_error = str(e)[:200]
                wait = 2 ** row.attempts
                row.next_try_at = datetime.now(UTC) + timedelta(seconds=wait)
                code = e.response.status_code if isinstance(e, httpx.HTTPStatusError) else type(e).__name__
                log.append(f"× {what} … {code} → {wait} 秒後に再送")
        db.commit()
    return log


def main():
    print("outbox ワーカー：送信待ちの残室数を予約サイトへ（1 秒ごと）", flush=True)
    while True:
        for line in run_once():
            print(line, flush=True)
        time.sleep(1)


if __name__ == "__main__":
    main()
