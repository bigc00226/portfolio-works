"""予約サイトごとの Webhook の形 → 共通の形（宿泊は check_in〜check_out の前の夜、日付は宿の日付）"""
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from .config import HOTEL_TZ


@dataclass
class Stay:
    action: str  # created / modified / cancelled
    external_id: str
    room: str
    check_in: date
    check_out: date  # この日の夜は泊まらない
    adults: int
    guest: str


def local_date(value: str) -> date:
    """'2026-12-24T00:00:00+09:00' → 宿の日付（宿の時刻に直してから日付にする）"""
    return datetime.fromisoformat(value).astimezone(HOTEL_TZ).date()


def from_mihon(p: dict) -> Stay:
    """みほんトラベル：checkin / checkout は時刻つき"""
    b = p["booking"]
    return Stay(
        action=p["event"].removeprefix("booking."),
        external_id=b["id"],
        room=b["room_type"],
        check_in=local_date(b["checkin"]),
        check_out=local_date(b["checkout"]),
        adults=b["adults"],
        guest=b["guest"],
    )


def from_tabisample(p: dict) -> Stay:
    """たびサンプル：stay_from〜stay_to は泊まる夜（stay_to は最終泊）"""
    return Stay(
        action={"NEW": "created", "CHANGE": "modified", "CANCEL": "cancelled"}[p["type"]],
        external_id=p["reservation_no"],
        room=p["plan"]["room"],
        check_in=date.fromisoformat(p["stay_from"]),
        check_out=date.fromisoformat(p["stay_to"]) + timedelta(days=1),
        adults=p["persons"],
        guest=p["name"],
    )


ADAPTERS = {"mihon": from_mihon, "tabisample": from_tabisample}
