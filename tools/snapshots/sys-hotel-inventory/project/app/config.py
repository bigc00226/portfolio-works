"""設定（開発用）。予約サイトとの共有の鍵は開発用の値"""
import os
from datetime import date, datetime
from zoneinfo import ZoneInfo

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql+psycopg://postgres@127.0.0.1:4714/postgres")
HOTEL_TZ = ZoneInfo("Asia/Tokyo")  # 宿の時刻（宿泊日はこの日付）

# 連携している予約サイト（架空）：名前・署名の鍵・在庫を送る先
SITES = {
    "mihon": {
        "name": "みほんトラベル",
        "secret": os.environ.get("MIHON_SECRET", "dev-mihon-secret"),
        "push_url": "http://127.0.0.1:4716/mihon/inventory",
    },
    "tabisample": {
        "name": "たびサンプル",
        "secret": os.environ.get("TABISAMPLE_SECRET", "dev-tabisample-secret"),
        "push_url": "http://127.0.0.1:4716/tabisample/inventory",
    },
}


def today() -> date:
    """きょう（開発中は環境変数 APP_TODAY で固定できる）"""
    fixed = os.environ.get("APP_TODAY")
    return date.fromisoformat(fixed) if fixed else datetime.now(HOTEL_TZ).date()
