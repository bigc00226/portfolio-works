"""管理画面（Jinja2 ＋ HTMX）：客室タイプ × 日付の残室と料金、室数の調整、予約の一覧、予約サイトへの送信"""
from datetime import date, timedelta

from fastapi import APIRouter, Depends, Form, Request
from fastapi.templating import Jinja2Templates
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .booking import enqueue
from .config import SITES
from .db import get_db
from .models import Booking, Inventory, Outbox, RoomType
from .rates import day_type, nights, night_price

router = APIRouter(prefix="/admin")
templates = Jinja2Templates(directory="app/templates")
DAYS = 14


def price(i: Inventory) -> int:
    """2 名・1 室・1 泊の料金（表に出す目安）"""
    return night_price(i.room_type, i.day, 2, 1)


def cell(request: Request, i: Inventory, edit: bool = False):
    return templates.TemplateResponse(request, "_cell.html", {"i": i, "edit": edit, "price": price})


def outbox_context(db: Session) -> dict:
    pending = db.scalar(select(func.count()).select_from(Outbox).where(Outbox.sent_at.is_(None)))
    retrying = db.scalars(select(Outbox).where(Outbox.sent_at.is_(None), Outbox.attempts > 0).order_by(Outbox.id)).all()
    sent = db.scalars(select(Outbox).where(Outbox.sent_at.is_not(None)).order_by(Outbox.sent_at.desc(), Outbox.id.desc()).limit(8)).all()
    return {"pending": pending, "retrying": retrying, "sent": sent, "sites": {k: v["name"] for k, v in SITES.items()}}


@router.get("")
def index(request: Request, start: date = date(2026, 12, 20), db: Session = Depends(get_db)):
    days = [start + timedelta(days=i) for i in range(DAYS)]
    types = db.scalars(select(RoomType).order_by(RoomType.id)).all()
    inv = {(i.room_type_id, i.day): i for i in db.scalars(select(Inventory).where(Inventory.day.in_(days)))}
    bookings = db.scalars(select(Booking).order_by(Booking.id.desc()).limit(10)).all()
    context = {
        "days": days, "types": types, "inv": inv, "kinds": {d: day_type(d) for d in days}, "price": price,
        "bookings": bookings, "nights": nights, "site_names": {k: v["name"] for k, v in SITES.items()},
        **outbox_context(db),
    }
    return templates.TemplateResponse(request, "admin.html", context)


@router.get("/cells/{room_type_id}/{day}")
def show_cell(request: Request, room_type_id: int, day: date, edit: bool = False, db: Session = Depends(get_db)):
    i = db.scalars(select(Inventory).where(Inventory.room_type_id == room_type_id, Inventory.day == day)).one()
    return cell(request, i, edit)


@router.post("/cells/{room_type_id}/{day}")
def set_total(request: Request, room_type_id: int, day: date, total: int = Form(), db: Session = Depends(get_db)):
    """室数の調整（販売済みより少なくはできない）→ 全部の予約サイトへ残室数を送る"""
    i = db.scalars(select(Inventory).where(Inventory.room_type_id == room_type_id, Inventory.day == day)).one()
    i.total = max(total, i.sold)
    enqueue(db, i.room_type, [day])
    db.commit()
    response = cell(request, i)
    response.headers["HX-Trigger"] = "outbox-changed"
    return response


@router.get("/outbox")
def outbox(request: Request, db: Session = Depends(get_db)):
    return templates.TemplateResponse(request, "_outbox.html", outbox_context(db))
