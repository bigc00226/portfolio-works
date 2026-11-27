"""開発用の DB：テーブルを作り直して、客室タイプ・在庫・予約サイトからの予約（架空）を入れる

    python scripts/db.py reset
"""
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import func, select  # noqa: E402

from app.booking import reserve  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.models import Booking, Inventory  # noqa: E402
from app.rates import nights, stay_price  # noqa: E402
from app.seed import seed_inventory  # noqa: E402

# 予約サイトから来ている予約（開発用・架空）：サイト・予約番号・客室・チェックイン・チェックアウト・人数・お客様
BOOKINGS = [
    ("mihon", "MT-251150", "WA8", "12/30", "1/2", 3, "サンプル ハナコ"),
    ("tabisample", "TS-0398", "WA10", "12/30", "1/1", 4, "テスト イチロウ"),
    ("mihon", "MT-251188", "ROT", "12/31", "1/1", 2, "ミホン ジロウ"),
    ("tabisample", "TS-0412", "ROT", "12/30", "1/2", 2, "サンプル サクラ"),
    ("mihon", "MT-251201", "WA8", "12/24", "12/26", 2, "テスト ミドリ"),
]


def day(s: str) -> date:
    m, d = map(int, s.split("/"))
    return date(2026 if m >= 6 else 2027, m, d)


def reset():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        types = {rt.code: rt for rt in seed_inventory(db)}
        for site, external_id, code, check_in, check_out, adults, guest in BOOKINGS:
            rt, ci, co = types[code], day(check_in), day(check_out)
            reserve(db, rt, nights(ci, co))
            db.add(Booking(site=site, external_id=external_id, room_type=rt, check_in=ci, check_out=co,
                           adults=adults, guest=guest, amount=stay_price(rt, ci, co, adults)))
        db.commit()
        n = db.scalar(select(func.count()).select_from(Inventory))
    print("テーブル：" + "・".join(Base.metadata.tables))
    print(f"開発用データ：客室タイプ {len(types)}・在庫 {n} 件（12/1〜1/31）・予約 {len(BOOKINGS)} 件")


if __name__ == "__main__":
    if sys.argv[1:] == ["reset"]:
        reset()
    else:
        print(__doc__)
