"""日次の取り込み（Cloud Run ジョブ mihon-etl-daily・Cloud Scheduler が毎朝 5:30 に起動）

  python -m etl.main                  前日（日本時間）の分
  python -m etl.main --date 2026-11-03
"""
import argparse
import datetime as dt
import logging
import sys

from .carrier_s3 import fetch_shipments
from .config import JST
from .ec_api import fetch_orders
from .load import load_orders, load_shipments
from .logs import setup
from .runlog import finish_run, notify, start_run
from .warehouse import warehouse

log = logging.getLogger("etl")


def main(argv=None) -> int:
    setup()
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", type=dt.date.fromisoformat)
    args = ap.parse_args(argv)
    day = args.date or dt.datetime.now(JST).date() - dt.timedelta(days=1)
    wh = warehouse()
    run = start_run(wh, "mihon-etl-daily", day)
    try:
        orders = fetch_orders(day)
        load_orders(wh, orders)
        log.info("受注：%d 件（EC 基盤の API）→ raw_ec.orders", len(orders))
        shipments = fetch_shipments(day)
        load_shipments(wh, shipments, day)
        log.info("配送状況：%d 件（S3）→ raw_carrier.shipments", len(shipments))
        finish_run(wh, run, "SUCCEEDED", orders=len(orders), shipments=len(shipments))
        return 0
    except Exception as e:
        log.exception("取り込みに失敗しました")
        finish_run(wh, run, "FAILED", error=f"{type(e).__name__}: {e}")
        notify(run, e)
        return 1  # 失敗で終わる（Cloud Run が記録して再試行する）
    finally:
        wh.close()


if __name__ == "__main__":
    sys.exit(main())
