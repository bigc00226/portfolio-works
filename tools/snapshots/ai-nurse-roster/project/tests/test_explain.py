"""解けないときの理由（roster/explain.py）のテスト：12/31 にリーダー 7 人が指定休（11/8 の追加と同じ）"""
import pytest

from roster import data
from roster.solve import solve
from test_app import page


@pytest.fixture(scope="module")
def late():
    p = data.load()
    p.fixed |= {("N02", 30), ("N05", 30), ("N08", 30)}
    p.wishes -= p.fixed
    return p, solve(p, seconds=10)


def test_infeasible_is_explained(late):
    p, res = late
    assert res["status"] == "INFEASIBLE"
    assert "12/31（木） 夜勤のリーダー" in res["why"]
    assert all("リーダー" in w or "指定休" in w for w in res["why"])


def test_page_shows_why(late, tmp_path, monkeypatch):
    p, res = late
    r = page(res, tmp_path, monkeypatch)
    assert "解けません" in r.text
    assert "N08 12/31（木） 指定休" in r.text
