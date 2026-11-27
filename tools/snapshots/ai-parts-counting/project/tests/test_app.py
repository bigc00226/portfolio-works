from fastapi.testclient import TestClient

from app import main


def test_station_page_and_api():
    c = TestClient(main.app)
    assert "部品セット A" in c.get("/?i=0").text
    r = c.get("/api/tray/0").json()
    assert set(r["diff"]) == {"bolt", "nut", "washer", "spring"} and r["ok"] == all(v == 0 for v in r["diff"].values())
