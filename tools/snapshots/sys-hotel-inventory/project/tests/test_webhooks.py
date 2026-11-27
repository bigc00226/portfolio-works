"""予約サイトの Webhook：署名・サイトごとの日付の形・再送"""
from datetime import date

from conftest import mihon, sign, sold, tabisample
from fastapi.testclient import TestClient

from app.main import app


def test_signature_required():
    """署名が合わない Webhook は 401。在庫は減らない"""
    body, _ = sign("mihon", mihon("created", "MT-1", "WA8", "2026-12-24", "2026-12-26"))
    r = TestClient(app).post("/webhooks/mihon", content=body, headers={"X-Signature": "0" * 64, "X-Event-Id": "evt-1"})
    assert r.status_code == 401
    assert sold("WA8", date(2026, 12, 24)) == 0


def test_tabisample_last_night(send):
    """たびサンプルの stay_to は最終泊：12/30〜1/1 は 3 泊（1/1 の夜も押さえる）"""
    status, res = send("tabisample", tabisample("NEW", "TS-1", "WA10", "2026-12-30", "2027-01-01"))
    assert (status, res["nights"]) == (201, 3)
    assert sold("WA10", date(2027, 1, 1)) == 1


def test_mihon_local_date(send):
    """みほんトラベルの checkin（日本時間の 0 時）は、宿の日付 12/24 の夜から"""
    send("mihon", mihon("created", "MT-1", "WA8", "2026-12-24", "2026-12-26"))
    assert [sold("WA8", date(2026, 12, d)) for d in (23, 24, 25)] == [0, 1, 1]


def test_resend_is_ignored(send):
    """同じイベントの再送は 200（処理済み）。予約と在庫は 1 回分だけ"""
    payload = tabisample("NEW", "TS-7", "WA8", "2026-12-24", "2026-12-25")
    assert send("tabisample", payload, event_id="evt-7")[0] == 201
    assert send("tabisample", payload, event_id="evt-7") == (200, {"result": "duplicate"})
    assert sold("WA8", date(2026, 12, 24)) == 1
