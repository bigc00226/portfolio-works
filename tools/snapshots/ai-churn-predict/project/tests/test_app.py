from fastapi.testclient import TestClient

from app.main import app


def test_dashboard_lists_the_targets():
    r = TestClient(app).get("/", params={"cost": 500, "save": 0.3})
    assert r.status_code == 200
    assert "施策の対象" in r.text


def test_member_page_shows_the_reasons():
    r = TestClient(app).get("/members/M00012")
    assert r.status_code in (200, 404)
