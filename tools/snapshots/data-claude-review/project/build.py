"""ローカルの検証環境（tools/bq_local.py）に作る：データセット → raw_pos（seed）

  python build.py
"""
import sys
from pathlib import Path

from tools.bq_local import BQError, BQLocal

SEED = {"raw_pos.stores": "seed/stores.csv", "raw_pos.orders": "seed/orders.csv", "raw_pos.order_items": "seed/order_items.csv"}


def main():
    bq = BQLocal()
    try:
        for f in sorted(Path("sql/ddl").glob("*.sql")):
            bq.execute(f.read_text(encoding="utf-8"))
        for table, path in SEED.items():
            n = bq.load_csv(table, path, replace=True)
            print(f"{table:<22}{n:>10,} 行  ← {path}")
    except BQError as e:
        print(f"エラー：{e}", file=sys.stderr)
        return 1
    finally:
        bq.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
