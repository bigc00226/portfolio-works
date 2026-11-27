"""在庫を押さえる・戻す（全泊まとめて）と予約の作成・変更・取消。在庫が変わった日は outbox へ"""
from datetime import date

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from .channels import Stay
from .config import SITES
from .models import Booking, Inventory, Outbox, RoomType
from .rates import nights, stay_price


class SoldOut(Exception):
    """満室（その期間のどこかの夜に空きがない）"""


def reserve(db: Session, rt: RoomType, days: list[date]) -> None:
    """全部の夜を 1 室ずつ押さえる。1 泊でも空きがなければ何も押さえない（呼び出し側がロールバック）"""
    if not days:
        return
    n = db.execute(
        update(Inventory)
        .where(Inventory.room_type_id == rt.id, Inventory.day.in_(days), Inventory.sold < Inventory.total)
        .values(sold=Inventory.sold + 1)
    ).rowcount
    if n != len(days):
        raise SoldOut(f"{rt.name}：空きのない夜があります")


def release(db: Session, rt: RoomType, days: list[date]) -> None:
    if days:
        db.execute(update(Inventory).where(Inventory.room_type_id == rt.id, Inventory.day.in_(days)).values(sold=Inventory.sold - 1))


def enqueue(db: Session, rt: RoomType, days: list[date]) -> None:
    """在庫が変わった日の残室数を、全部の予約サイトへの送信待ちにする（同じトランザクション）"""
    rows = db.execute(
        select(Inventory.day, Inventory.total - Inventory.sold)
        .where(Inventory.room_type_id == rt.id, Inventory.day.in_(days))
        .order_by(Inventory.day)
    ).all()
    for site in SITES:
        for day, available in rows:
            db.add(Outbox(site=site, room_type_code=rt.code, day=day, available=available))


def room_type(db: Session, code: str) -> RoomType:
    return db.scalars(select(RoomType).where(RoomType.code == code)).one()


def book(db: Session, site: str, stay: Stay) -> Booking:
    rt = room_type(db, stay.room)
    days = nights(stay.check_in, stay.check_out)
    reserve(db, rt, days)
    b = Booking(
        site=site, external_id=stay.external_id, room_type=rt, check_in=stay.check_in, check_out=stay.check_out,
        adults=stay.adults, guest=stay.guest, amount=stay_price(rt, stay.check_in, stay.check_out, stay.adults),
    )
    db.add(b)
    enqueue(db, rt, days)
    return b


def modify(db: Session, b: Booking, stay: Stay) -> Booking:
    """変更は差分だけ：外れた夜を戻し、増えた夜を押さえる（客室タイプが変わるときは全泊）"""
    rt = room_type(db, stay.room)
    old, new = set(nights(b.check_in, b.check_out)), set(nights(stay.check_in, stay.check_out))
    if rt.id != b.room_type_id:
        release(db, b.room_type, sorted(old))
        reserve(db, rt, sorted(new))
        enqueue(db, b.room_type, sorted(old))
        enqueue(db, rt, sorted(new))
    else:
        release(db, rt, sorted(old - new))
        reserve(db, rt, sorted(new - old))
        enqueue(db, rt, sorted(old ^ new))
    b.room_type, b.check_in, b.check_out, b.adults = rt, stay.check_in, stay.check_out, stay.adults
    b.amount = stay_price(rt, stay.check_in, stay.check_out, stay.adults)
    return b


def cancel(db: Session, b: Booking) -> Booking:
    days = nights(b.check_in, b.check_out)
    release(db, b.room_type, days)
    enqueue(db, b.room_type, days)
    b.status = "cancelled"
    return b
