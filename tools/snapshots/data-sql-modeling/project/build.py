"""ローカルの検証環境（tools/bq_local.py）に作る：seed の CSV → raw → stg → int → mart

  python build.py              全部（raw は seed/ の CSV から読み直す）
  python build.py stg int      指定した層だけ（sql/<層>/*.sql を名前の順に）

本番では同じ SQL を Dataform（または bq query）で、毎朝の連携のあとに流す。
"""
import sys
import time
from pathlib import Path

from tools.bq_local import BQError, BQLocal

LAYERS = ["raw", "stg", "int", "mart"]
SEEDS = {
    "raw_ec.members": "seed/ec_members.csv",
    "raw_ec.orders": "seed/ec_orders.csv",
    "raw_ec.card_links": "seed/card_links.csv",
    "raw_pos.cards": "seed/pos_cards.csv",
    "raw_pos.sales": "seed/pos_sales.csv",
}


def rows(bq, table):
    return bq.execute(f"SELECT COUNT(*) FROM `mihon-dwh-dev.{table}`")[1][0][0]


def main(argv):
    layers = argv or LAYERS
    t0 = time.perf_counter()
    bq = BQLocal()
    try:
        if "raw" in layers:
            for f in ["sql/ddl/00_datasets.sql", "sql/ddl/10_raw.sql"]:
                bq.execute(Path(f).read_text(encoding="utf-8"))
            for table, csv in SEEDS.items():
                bq.load_csv(table, csv, replace=True)
                print(f"{table:<30}{rows(bq, table):>9,} 行  ← {csv}")
        for layer in [x for x in layers if x != "raw"]:
            for f in sorted(Path("sql", layer).glob("*.sql")):
                bq.execute(f.read_text(encoding="utf-8"))
                table = f"{layer}.{f.stem}"
                print(f"{table:<30}{rows(bq, table):>9,} 行  ← {f.as_posix()}")
    except BQError as e:
        print(f"エラー：{e}", file=sys.stderr)
        return 1
    finally:
        bq.close()
    print(f"完了（{time.perf_counter() - t0:.1f} 秒）")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
