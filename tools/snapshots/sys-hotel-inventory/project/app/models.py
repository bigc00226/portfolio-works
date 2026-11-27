"""客室タイプ・在庫（客室タイプ × 宿泊日）・予約・受け取った Webhook・送信待ち（outbox）"""
from datetime import date, datetime

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class RoomType(Base):
    """客室タイプと 1 人あたりの料金（1 泊 2 食・税込）"""

    __tablename__ = "room_types"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(8), unique=True)
    name: Mapped[str] = mapped_column(String(40))
    capacity: Mapped[int]
    price_weekday: Mapped[int]  # 平日
    price_holiday_eve: Mapped[int]  # 休前日（土曜・祝日の前日）
    price_peak: Mapped[int]  # 特定日（年末年始）


class Inventory(Base):
    """在庫：客室タイプ × 宿泊日の室数と販売済み"""

    __tablename__ = "inventory"
    __table_args__ = (
        UniqueConstraint("room_type_id", "day"),
        CheckConstraint("sold >= 0 AND sold <= total", name="sold_within_total"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    room_type_id: Mapped[int] = mapped_column(ForeignKey("room_types.id"))
    day: Mapped[date] = mapped_column(Date)
    total: Mapped[int]
    sold: Mapped[int] = mapped_column(default=0)
    room_type: Mapped[RoomType] = relationship()


class Booking(Base):
    """予約サイトからの予約（check_in の夜から check_out の前の夜まで）"""

    __tablename__ = "bookings"
    __table_args__ = (UniqueConstraint("site", "external_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    site: Mapped[str] = mapped_column(String(20))
    external_id: Mapped[str] = mapped_column(String(40))
    room_type_id: Mapped[int] = mapped_column(ForeignKey("room_types.id"))
    check_in: Mapped[date] = mapped_column(Date)
    check_out: Mapped[date] = mapped_column(Date)
    adults: Mapped[int]
    guest: Mapped[str] = mapped_column(String(40))
    amount: Mapped[int]
    status: Mapped[str] = mapped_column(String(10), default="booked")
    room_type: Mapped[RoomType] = relationship()


class WebhookEvent(Base):
    """受け取った Webhook のイベント ID（同じイベントは 1 回だけ処理する）"""

    __tablename__ = "webhook_events"
    __table_args__ = (UniqueConstraint("site", "event_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    site: Mapped[str] = mapped_column(String(20))
    event_id: Mapped[str] = mapped_column(String(60))
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Outbox(Base):
    """予約サイトへ送る残室数（在庫と同じトランザクションで書き、ワーカーが送る）"""

    __tablename__ = "outbox"
    id: Mapped[int] = mapped_column(primary_key=True)
    site: Mapped[str] = mapped_column(String(20))
    room_type_code: Mapped[str] = mapped_column(String(8))
    day: Mapped[date] = mapped_column(Date)
    available: Mapped[int]
    attempts: Mapped[int] = mapped_column(default=0)
    next_try_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_error: Mapped[str | None] = mapped_column(String(200))
