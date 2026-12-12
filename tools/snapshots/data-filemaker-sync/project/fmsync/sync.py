"""FileMaker（法人営業の見積）→ BigQuery（filemaker_raw）。毎回、全件を入れ替える

  python -m fmsync.sync
"""
import sys
import time

from fmsync import config
from fmsync.fm_client import FileMakerClient
from fmsync.transform import to_row
from fmsync.warehouse import warehouse


def fetch(fm: FileMakerClient, spec) -> list[tuple]:
    layout, _, fields = spec
    rows = [to_row(r["fieldData"], fields) for r in fm.iter_records(layout)]
    print(f"  {layout}  {len(rows):,} 件")
    return rows


def main() -> int:
    t0 = time.perf_counter()
    with FileMakerClient() as fm:
        print(f"FileMaker（{config.FM_DATABASE}）から取得")
        # 明細は、ポータル（既定で 50 行まで）ではなく、明細のレイアウトから全件を取る
        got = [(spec, fetch(fm, spec)) for spec in (config.CUSTOMERS, config.QUOTES, config.LINES)]
    wh = warehouse()
    try:
        for (_, table, fields), rows in got:
            wh.replace(f"{config.DATASET}.{table}", list(fields.values()), rows)
    finally:
        wh.close()
    print(f"BigQuery（{config.DATASET}）に読み込み：" + "・".join(f"{t} {len(r):,} 行" for (_, t, _), r in got)
          + f"（{time.perf_counter() - t0:.1f} 秒）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
