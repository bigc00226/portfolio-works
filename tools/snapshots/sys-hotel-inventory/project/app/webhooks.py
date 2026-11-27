"""予約サイトからの Webhook：署名（HMAC-SHA256）を確かめ、同じイベントは 1 回だけ処理する"""
import hashlib
import hmac
import json

from fastapi import APIRouter, Depends, Header, Request
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .booking import SoldOut, book, cancel, modify
from .channels import ADAPTERS, Stay
from .config import SITES
from .db import get_db
from .models import Booking, WebhookEvent
from .rates import nights

router = APIRouter()


def signed(site: str, body: bytes, signature: str) -> bool:
    expected = hmac.new(SITES[site]["secret"].encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def apply(db: Session, site: str, stay: Stay) -> Booking | None:
    if stay.action == "created":
        return book(db, site, stay)
    b = db.scalars(select(Booking).where(Booking.site == site, Booking.external_id == stay.external_id)).first()
    if b is None:
        return None
    return modify(db, b, stay) if stay.action == "modified" else cancel(db, b)


def handle(db: Session, site: str, event_id: str, signature: str, body: bytes) -> tuple[int, dict]:
    """Webhook 1 通の処理 → (HTTP ステータス, 応答)"""
    if site not in SITES:
        return 404, {"error": "unknown site"}
    if not signed(site, body, signature):
        return 401, {"error": "bad signature"}
    # 同じイベント（再送）は 1 回だけ処理する
    claimed = db.scalar(
        insert(WebhookEvent).values(site=site, event_id=event_id).on_conflict_do_nothing().returning(WebhookEvent.id)
    )
    if claimed is None:
        return 200, {"result": "duplicate"}
    stay = ADAPTERS[site](json.loads(body))
    try:
        b = apply(db, site, stay)
        if b is None:
            db.rollback()
            return 404, {"error": "booking not found"}
        db.commit()
    except SoldOut as e:
        db.rollback()
        return 409, {"error": "sold out", "detail": str(e)}
    return (201 if stay.action == "created" else 200), {
        "result": stay.action,
        "booking": b.id,
        "nights": len(nights(b.check_in, b.check_out)),
        "amount": b.amount,
    }


async def raw_body(request: Request) -> bytes:
    return await request.body()


@router.post("/webhooks/{site}")
def receive(
    site: str,
    body: bytes = Depends(raw_body),
    x_signature: str = Header(),
    x_event_id: str = Header(),
    db: Session = Depends(get_db),
):
    status, payload = handle(db, site, x_event_id, x_signature, body)
    return JSONResponse(payload, status_code=status)
