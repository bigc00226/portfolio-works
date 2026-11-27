"""勤務表の画面（app/）のテスト"""
import json

from fastapi.testclient import TestClient

from app import main


def page(res, tmp_path, monkeypatch):
    path = tmp_path / "roster.json"
    path.write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(main, "RESULT", path)
    return TestClient(main.app).get("/")


def test_page_shows_the_roster(december, tmp_path, monkeypatch):
    p, res = december
    r = page(res, tmp_path, monkeypatch)
    assert r.status_code == 200
    assert r.text.count('<tr class="nurse') == len(p.nurses)
    assert r.text.count('<td class="c-n') == 3 * len(p.days)  # 夜勤は毎晩 3 人
