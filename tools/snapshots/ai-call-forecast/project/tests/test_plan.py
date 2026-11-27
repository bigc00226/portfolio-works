"""人員計画（forecast/plan.py）のテスト"""
from forecast import plan

HOURS = {"早番": range(0, 18), "朝パート": range(0, 8), "中番": range(4, 22), "遅番": range(6, 24)}


def test_staff_adds_shrinkage():
    assert plan.staff(70) == 100  # 70 ÷ (1 − 0.3)


def test_shifts_cover_every_slot():
    need = [10, 30, 45, 35, 25, 22, 20, 21, 24, 26, 25, 24, 23, 22, 21, 20, 19, 18, 16, 15, 13, 12, 9, 8]
    s = plan.shifts(need)
    for i, n in enumerate(need):
        assert sum(v for k, v in s.items() if i in HOURS[k]) >= n
