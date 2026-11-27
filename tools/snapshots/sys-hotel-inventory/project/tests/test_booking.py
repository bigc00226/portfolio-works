"""在庫：全泊か 0 泊か・変更は差分だけ・取消と送信待ち（outbox）"""
from datetime import date

import pytest
from conftest import sold, stay
from sqlalchemy import select

from app.booking import SoldOut, book, cancel, modify
from app.db import SessionLocal
from app.models import Outbox


def test_all_nights_or_none():
    """1 泊でも空きがなければ満室（SoldOut）。ほかの夜も押さえない（全泊か 0 泊か）"""
    with SessionLocal() as db:
        for n in range(2):  # 露天風呂付き客室（2 室）の 12/25 を満室に
            book(db, "mihon", stay("2026-12-25", "2026-12-26", "ROT", f"MT-{n}"))
        db.commit()
        with pytest.raises(SoldOut):
            book(db, "mihon", stay("2026-12-24", "2026-12-27", "ROT", "MT-9"))
        db.rollback()
    assert [sold("ROT", date(2026, 12, d)) for d in (24, 25, 26)] == [0, 2, 0]


def test_modify_by_diff():
    """変更は差分だけ：12/24〜26 → 12/25〜27 なら、24 日を戻して 26 日を押さえる（25 日はそのまま）"""
    with SessionLocal() as db:
        b = book(db, "mihon", stay("2026-12-24", "2026-12-26"))
        db.commit()
        modify(db, b, stay("2026-12-25", "2026-12-27", action="modified"))
        db.commit()
    assert [sold("WA8", date(2026, 12, d)) for d in (24, 25, 26)] == [0, 1, 1]


def test_modify_to_full_keeps_booking():
    """変更先に空きがなければ満室。元の予約と在庫はそのまま"""
    with SessionLocal() as db:
        for n in range(2):
            book(db, "mihon", stay("2026-12-26", "2026-12-27", "ROT", f"MT-{n}"))
        b = book(db, "tabisample", stay("2026-12-24", "2026-12-26", "ROT", "TS-1"))
        db.commit()
        with pytest.raises(SoldOut):
            modify(db, b, stay("2026-12-25", "2026-12-27", "ROT", "TS-1", "modified"))
        db.rollback()
    assert [sold("ROT", date(2026, 12, d)) for d in (24, 25, 26)] == [1, 1, 2]


def test_cancel_releases_all_and_queues_sites():
    """取消は全泊を戻し、変わった日の残室数を全部の予約サイトへの送信待ちにする"""
    with SessionLocal() as db:
        b = book(db, "mihon", stay("2026-12-24", "2026-12-26"))
        db.commit()
        cancel(db, b)
        db.commit()
        last = db.scalars(select(Outbox).order_by(Outbox.id.desc()).limit(4)).all()
    assert [sold("WA8", date(2026, 12, d)) for d in (24, 25)] == [0, 0]
    assert sorted((o.site, o.day.day, o.available) for o in last) == [
        ("mihon", 24, 6), ("mihon", 25, 6), ("tabisample", 24, 6), ("tabisample", 25, 6),
    ]
