"""モデル（roster/model.py）のテスト：12 月の合成データで実際に解く"""
from roster.check import violations
from roster.report import stats


def test_december_passes_every_rule(december):
    p, res = december
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    assert violations(p, res["roster"]) == []


def test_november_carries_over(december):
    """11/30 に夜勤の人は 12/1 が明け、11/30 に明けの人は 12/1 が休み"""
    p, res = december
    for i, s in p.last.items():
        if s[-1] == "夜":
            assert res["roster"][i][0] == "明"
        if s[-1] == "明":
            assert res["roster"][i][0] == "休"


def test_nights_and_weekends_are_fair(december):
    """夜勤の回数（リーダー・一般）と土日・年末の勤務の差は 1 まで"""
    p, res = december
    s = stats(p, res["roster"])
    assert s["night_range"][1] - s["night_range"][0] <= 1
    assert s["weekend_range"][1] - s["weekend_range"][0] <= 1
