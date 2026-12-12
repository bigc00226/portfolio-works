"""架空のデータを seed/ に作る：みほん生活館の 12 店舗の、4 年分（2022-11〜2026-10）の注文と明細

  python devtools/make_seed.py

決まった乱数の種から作る。注文の total は、その注文の明細の amount の合計。
"""
import csv
import datetime as dt
import random
from pathlib import Path

STORES = [("S01", "吉祥寺店", "2009-04-01"), ("S02", "三鷹店", "2011-10-01"), ("S03", "立川店", "2012-03-01"),
          ("S04", "国分寺店", "2013-09-01"), ("S05", "府中店", "2014-04-01"), ("S06", "調布店", "2015-11-01"),
          ("S07", "町田店", "2016-04-01"), ("S08", "八王子店", "2017-03-01"), ("S09", "所沢店", "2018-10-01"),
          ("S10", "川越店", "2019-04-01"), ("S11", "大宮店", "2021-03-01"), ("S12", "浦和店", "2022-09-01")]
ITEMS = [(f"I{n:04d}", p) for n, p in enumerate([110, 198, 220, 330, 398, 440, 550, 660, 880, 980, 1100, 1480, 1980, 2480, 3300], 1)]


def main():
    r = random.Random(20261108)
    Path("seed").mkdir(exist_ok=True)
    with open("seed/stores.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["store_code", "store_name", "opened_on"])
        w.writerows(STORES)
    day, last = dt.date(2022, 11, 1), dt.date(2026, 10, 31)
    n_orders = n_items = 0
    with open("seed/orders.csv", "w", newline="", encoding="utf-8") as fo, open("seed/order_items.csv", "w", newline="", encoding="utf-8") as fi:
        wo, wi = csv.writer(fo), csv.writer(fi)
        wo.writerow(["order_id", "store_code", "order_date", "ordered_at", "total", "payment"])
        wi.writerow(["order_id", "order_date", "line_no", "item_code", "quantity", "amount"])
        while day <= last:
            busy = 1.3 if day.weekday() >= 5 else 1.0
            for code, _, _ in STORES:
                for k in range(int(r.gauss(34 * busy, 5))):
                    oid = f"{code}-{day:%Y%m%d}-{k + 1:04d}"
                    t = dt.datetime.combine(day, dt.time(10)) + dt.timedelta(seconds=r.randrange(10 * 3600)) - dt.timedelta(hours=9)
                    total = 0
                    for line in range(1, r.choice([1, 1, 2, 2, 2, 3, 3, 4, 5, 6]) + 1):
                        code_i, price = r.choice(ITEMS)
                        q = r.choice([1, 1, 1, 2, 2, 3])
                        wi.writerow([oid, day, line, code_i, q, price * q])
                        total += price * q
                        n_items += 1
                    wo.writerow([oid, code, day, f"{t:%Y-%m-%d %H:%M:%S}+00", total, r.choice(["cash", "card", "card", "qr"])])
                    n_orders += 1
            day += dt.timedelta(days=1)
    print(f"seed/stores.csv        {len(STORES):>9,} 行")
    print(f"seed/orders.csv        {n_orders:>9,} 行（2022-11-01〜2026-10-31）")
    print(f"seed/order_items.csv   {n_items:>9,} 行")


if __name__ == "__main__":
    main()
