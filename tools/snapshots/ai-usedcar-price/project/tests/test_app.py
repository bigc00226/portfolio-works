from fastapi.testclient import TestClient

from app.main import app


def test_appraisal_page_shows_price_and_range():
    r = TestClient(app).get("/", params={"model": "SUV F", "year": 2020, "mileage_km": 48000})
    assert r.status_code == 200
    assert "査定額" in r.text and "10〜90%" in r.text
