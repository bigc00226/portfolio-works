"""MySQL の値 → BigQuery に読み込む CSV の値（型ごと）"""
import datetime as dt
from zoneinfo import ZoneInfo

JST = ZoneInfo("Asia/Tokyo")  # 基幹の DATETIME は日本時間（時刻の帯なし）


def to_bq(value: str | None, mysql_type: str) -> str:
    """CSV の 1 つの値（空の値は NULL）"""
    if value is None:
        return ""
    if mysql_type == "datetime":
        if value.startswith("0000-00-00"):  # MySQL のゼロ日付は「値なし」
            return ""
        local = dt.datetime.fromisoformat(value).replace(tzinfo=JST)  # 日本時間の時刻として
        return local.isoformat(sep=" ")  # 2026-10-31 23:30:00+09:00
    if mysql_type == "tinyint(1)":
        return "true" if value == "1" else "false"
    return value
