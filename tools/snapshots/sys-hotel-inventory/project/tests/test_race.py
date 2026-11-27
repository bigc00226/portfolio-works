"""同時：同じイベントの再送が同時に届く・最後の 1 室に 2 つの予約サイトから同時に（本物のスレッドと DB の接続）"""
import threading
from datetime import date

from conftest import mihon, sign, sold, stay, tabisample
from sqlalchemy import func, select

from app.booking import book
from app.db import SessionLocal
from app.models import Booking
from app.webhooks import handle


def at_once(calls):
    """Webhook を、別々のスレッド・別々の DB の接続で同時に処理する"""
    start, results = threading.Barrier(len(calls)), [None] * len(calls)

    def run(i, site, payload, event_id):
        body, signature = sign(site, payload)
        start.wait()
        with SessionLocal() as db:
            results[i] = handle(db, site, event_id, signature, body)

    threads = [threading.Thread(target=run, args=(i, *c)) for i, c in enumerate(calls)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return results


def test_same_event_at_once():
    """同じイベントが 3 通同時に届いても、予約は 1 件・在庫は 1 室分"""
    payload = tabisample("NEW", "TS-1", "WA10", "2026-12-26", "2026-12-27")
    results = at_once([("tabisample", payload, "evt-1")] * 3)
    assert sorted(status for status, _ in results) == [200, 200, 201]
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Booking)) == 1
    assert sold("WA10", date(2026, 12, 26)) == 1


def test_last_room_two_sites():
    """最後の 1 室に 2 つの予約サイトから同時に：1 件は成立、1 件は満室で 409（売りすぎない）"""
    with SessionLocal() as db:
        book(db, "mihon", stay("2026-12-25", "2026-12-26", "ROT", "MT-0"))
        db.commit()
    results = at_once([
        ("mihon", mihon("created", "MT-2", "ROT", "2026-12-25", "2026-12-26"), "evt-m"),
        ("tabisample", tabisample("NEW", "TS-2", "ROT", "2026-12-25", "2026-12-25"), "evt-t"),
    ])
    assert sorted(status for status, _ in results) == [201, 409]
    assert sold("ROT", date(2026, 12, 25)) == 2
