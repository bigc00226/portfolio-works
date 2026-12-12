"""開発用の raw.ec_orders（架空のデータ）。ETL と同じく、毎晩 2 時に「前日に作成・更新された注文」を読み込んだ形にする

  python devtools/make_raw.py                          10/02〜11/12 の夜の分で作り直す
  python devtools/make_raw.py --add-night 2026-11-13   その夜の分を足す
"""
import argparse
import datetime as dt
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from bq_local import BQLocal  # noqa: E402

JST = dt.timezone(dt.timedelta(hours=9))
FIRST, LAST = dt.date(2026, 10, 1), dt.date(2026, 11, 13)  # 注文の日
NIGHTS = (dt.date(2026, 10, 2), dt.date(2026, 11, 12))  # 最初に読み込む夜
TABLE = "raw.ec_orders"
COLS = ["order_id", "member_id", "ordered_at", "status", "amount", "shipping_fee", "updated_at", "_loaded_at"]
PRICES = [980, 1480, 1980, 2480, 2980, 3480, 3980, 4980, 5980, 7980, 9800, 12800]


def changes(seed=20261114):
    """注文ごとの状態の変化（受注 → 出荷済み、または受注 → キャンセル）"""
    rnd = random.Random(seed)
    out = []
    day = FIRST
    while day <= LAST:
        midnight = dt.datetime.combine(day, dt.time(), JST)
        for i in range(rnd.randint(130, 170) + (40 if day.weekday() >= 5 else 0)):
            at = midnight + dt.timedelta(seconds=rnd.randint(6 * 3600, 24 * 3600 - 1))
            items = rnd.choice(PRICES) * rnd.choice([1, 1, 1, 2])
            fee = 0 if items >= 5000 else 550
            order = {"order_id": f"EC-{day:%y%m%d}-{i + 1:04d}", "member_id": f"M{rnd.randint(1, 4800):06d}",
                     "ordered_at": at, "amount": items + fee, "shipping_fee": fee}
            out.append({**order, "status": "受注", "updated_at": at})
            if rnd.random() < 0.06:
                out.append({**order, "status": "キャンセル", "updated_at": at + dt.timedelta(minutes=rnd.randint(10, 30 * 60))})
            else:
                ship = midnight + dt.timedelta(days=rnd.choice([1, 1, 2]), seconds=rnd.randint(10 * 3600, 17 * 3600))
                out.append({**order, "status": "出荷済み", "updated_at": ship})
        day += dt.timedelta(days=1)
    return out


def night(rows, day):
    """その夜（day の 2 時）に ETL が読み込む行：前日に作成・更新された注文の、その日の終わりの状態"""
    start = dt.datetime.combine(day - dt.timedelta(days=1), dt.time(), JST)
    latest = {}
    for r in sorted(rows, key=lambda r: r["updated_at"]):
        if start <= r["updated_at"] < start + dt.timedelta(days=1):
            latest[r["order_id"]] = r
    loaded = dt.datetime.combine(day, dt.time(2, 0, 41), JST)
    return [tuple({**r, "_loaded_at": loaded}[c] for c in COLS) for r in latest.values()]


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--add-night", type=dt.date.fromisoformat, help="その夜の分を足す（YYYY-MM-DD）")
    a = ap.parse_args()
    rows = changes()
    if a.add_night:
        bq = BQLocal()
        n = bq.execute(f"SELECT COUNT(*) FROM `{TABLE}` WHERE DATE(_loaded_at, 'Asia/Tokyo') = '{a.add_night}'")[1][0][0]
        if n:
            sys.exit(f"{a.add_night:%m/%d} の夜の分は、もう読み込んであります（{n:,} 行）")
        add = night(rows, a.add_night)
        bq.load_rows(TABLE, COLS, add)
        total = bq.execute(f"SELECT COUNT(*) FROM `{TABLE}`")[1][0][0]
        print(f"{TABLE}：{a.add_night:%m/%d} の夜の分 {len(add):,} 行を追加（全部で {total:,} 行）")
        return
    db = Path("data/bq_local.duckdb")
    db.parent.mkdir(exist_ok=True)
    db.unlink(missing_ok=True)
    bq = BQLocal(str(db))
    bq.execute(Path("sql/ddl/raw.sql").read_text(encoding="utf-8"))
    day, total = NIGHTS[0], []
    while day <= NIGHTS[1]:
        total += night(rows, day)
        day += dt.timedelta(days=1)
    bq.load_rows(TABLE, COLS, total)
    orders = len({r[0] for r in total})
    print(f"{TABLE}：{NIGHTS[0]:%m/%d}〜{NIGHTS[1]:%m/%d} の夜の分 {len(total):,} 行（注文 {orders:,} 件）")


if __name__ == "__main__":
    main()
