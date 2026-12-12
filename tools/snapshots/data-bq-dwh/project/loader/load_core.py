"""基幹（MySQL）のダンプ → CSV（out/<テーブル>.csv）→ raw_mysql の各テーブル

  python -m loader.load_core dumps/mihon_core_20261101.sql            CSV を書く（本番は GCS に置いて bq load）
  python -m loader.load_core dumps/mihon_core_20261101.sql --local    ローカルの検証環境（tools/bq_local.py）にも読み込む
"""
import argparse
import csv
import sys
import time
from pathlib import Path

from tools.bq_local import BQLocal

from .convert import to_bq
from .mysql_dump import columns, rows

TABLES = ["stores", "products", "orders", "order_items", "daily_closing"]


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("dump")
    ap.add_argument("--out", default="out")
    ap.add_argument("--local", action="store_true")
    args = ap.parse_args(argv)
    out = Path(args.out)
    out.mkdir(exist_ok=True)
    cols = columns(args.dump)
    bq = BQLocal() if args.local else None
    for table in TABLES:
        t0 = time.perf_counter()
        types = [t for _, t in cols[table]]
        path = out / f"{table}.csv"
        n = 0
        with open(path, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f)
            w.writerow([c for c, _ in cols[table]])
            for r in rows(args.dump, table):
                w.writerow([to_bq(v, t) for v, t in zip(r, types)])
                n += 1
        line = f"{table:14} {n:>9,} 行 → {path.as_posix()}"
        if bq:
            bq.load_csv(f"raw_mysql.{table}", str(path), replace=True)
            line += f" → raw_mysql.{table}"
        print(f"{line}（{time.perf_counter() - t0:.1f} 秒）")
    if bq:
        bq.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
