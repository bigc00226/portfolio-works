"""raw_ec・raw_carrier への読み込み"""
import datetime as dt
from pathlib import Path

ORDER_COLS = ["order_id", "member_id", "status", "total_amount", "ordered_at", "updated_at"]
SHIP_COLS = ["tracking_no", "order_id", "carrier_status", "status_at", "file_date"]
MERGE_ORDERS = Path(__file__).parent.parent.joinpath("sql", "merge_orders.sql").read_text(encoding="utf-8")


def load_orders(wh, orders: list[dict]) -> None:
    rows = [tuple(o[c] for c in ORDER_COLS) for o in orders]
    wh.replace("raw_ec.orders_stage", ORDER_COLS, rows)  # 作業用のテーブルを毎回入れ替える
    wh.query(MERGE_ORDERS)  # 受注番号で突き合わせて更新・追加（何度実行しても同じ）


def load_shipments(wh, shipments: list[dict], day: dt.date) -> None:
    rows = [(s["tracking_no"], int(s["order_id"]), s["carrier_status"], s["status_at"], day) for s in shipments]
    wh.query("DELETE FROM `mihon-dwh-dev.raw_carrier.shipments` WHERE file_date = @day", {"day": day})
    wh.insert("raw_carrier.shipments", SHIP_COLS, rows)
