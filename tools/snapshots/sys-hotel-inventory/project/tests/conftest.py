"""テスト用の PostgreSQL：メモリ上の PGlite を 4715 番で起動して使う（開発用のデータとは別）"""
import hashlib
import hmac
import json
import os
import socket
import subprocess
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.environ["DATABASE_URL"] = "postgresql+psycopg://postgres@127.0.0.1:4715/postgres"

import pytest  # noqa: E402
from sqlalchemy import select, text  # noqa: E402

from app.channels import Stay  # noqa: E402
from app.config import SITES  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.models import Inventory, RoomType  # noqa: E402
from app.seed import seed_inventory  # noqa: E402
from app.webhooks import handle  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def pglite():
    server = ROOT / "node_modules/@electric-sql/pglite-socket/dist/scripts/server.js"
    p = subprocess.Popen(["node", str(server), "--port=4715", "--max-connections=24"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(150):
        try:
            socket.create_connection(("127.0.0.1", 4715), timeout=0.2).close()
            break
        except OSError:
            time.sleep(0.1)
    Base.metadata.create_all(engine)
    yield
    engine.dispose()
    p.terminate()
    p.wait()


@pytest.fixture(autouse=True)
def rooms(pglite):
    """毎回、空の在庫から（客室タイプ 3・12/1〜1/31）"""
    with SessionLocal() as db:
        db.execute(text("TRUNCATE " + ", ".join(Base.metadata.tables) + " RESTART IDENTITY CASCADE"))
        types = {rt.code: rt for rt in seed_inventory(db)}
        db.commit()
    return types


def sign(site, payload):
    body = json.dumps(payload, ensure_ascii=False).encode()
    return body, hmac.new(SITES[site]["secret"].encode(), body, hashlib.sha256).hexdigest()


@pytest.fixture
def send():
    """Webhook を 1 通処理する（署名つき）→ (ステータス, 応答)"""
    def _send(site, payload, event_id="evt-1"):
        body, signature = sign(site, payload)
        with SessionLocal() as db:
            return handle(db, site, event_id, signature, body)
    return _send


def sold(code, day):
    with SessionLocal() as db:
        return db.scalar(select(Inventory.sold).join(RoomType).where(RoomType.code == code, Inventory.day == day))


def mihon(event, booking_id, room, checkin, checkout, adults=2):
    """みほんトラベルの Webhook（checkin / checkout は日本時間の 0 時）"""
    return {"event": f"booking.{event}", "booking": {
        "id": booking_id, "room_type": room, "adults": adults, "guest": "テスト タロウ",
        "checkin": f"{checkin}T00:00:00+09:00", "checkout": f"{checkout}T00:00:00+09:00"}}


def tabisample(kind, reservation_no, room, stay_from, stay_to, persons=2):
    """たびサンプルの Webhook（stay_to は最終泊）"""
    return {"type": kind, "reservation_no": reservation_no, "plan": {"room": room},
            "stay_from": stay_from, "stay_to": stay_to, "persons": persons, "name": "テスト ハナコ"}


def stay(check_in, check_out, room="WA8", external_id="MT-1", action="created"):
    return Stay(action, external_id, room, date.fromisoformat(check_in), date.fromisoformat(check_out), 2, "テスト タロウ")
