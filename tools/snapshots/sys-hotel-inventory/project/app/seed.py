"""客室タイプと在庫（2026/12/1〜2027/1/31）。開発用データとテストで使う"""
from datetime import date, timedelta

from sqlalchemy.orm import Session

from .models import Inventory, RoomType

# コード・名前・定員・室数・1 人あたりの料金（平日・休前日・特定日）
ROOM_TYPES = [
    ("WA8", "和室 8 畳", 3, 6, 16_500, 20_900, 24_200),
    ("WA10", "和室 10 畳", 4, 4, 18_700, 23_100, 26_400),
    ("ROT", "露天風呂付き客室", 2, 2, 29_700, 35_200, 39_600),
]
FIRST, LAST = date(2026, 12, 1), date(2027, 1, 31)


def seed_inventory(db: Session) -> list[RoomType]:
    types = []
    for code, name, capacity, rooms, weekday, eve, peak in ROOM_TYPES:
        rt = RoomType(code=code, name=name, capacity=capacity, price_weekday=weekday, price_holiday_eve=eve, price_peak=peak)
        db.add(rt)
        db.flush()
        d = FIRST
        while d <= LAST:
            db.add(Inventory(room_type_id=rt.id, day=d, total=rooms, sold=0))
            d += timedelta(days=1)
        types.append(rt)
    return types
