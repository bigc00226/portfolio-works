"""人員計画の画面（app/）のテスト：保存した計画と検証の結果を表示する"""
from fastapi.testclient import TestClient

from app.main import app


def test_page_shows_the_day():
    r = TestClient(app).get("/?day=2026-11-03")
    assert r.status_code == 200
    assert "11/03" in r.text and "文化の日" in r.text
    assert r.text.count('class="slot-row"') == 24
