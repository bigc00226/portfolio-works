"""料金：平日・休前日・特定日 × 人数、連泊割"""
from datetime import date

from app.rates import day_type, night_price, stay_price


def test_weekday_two_adults(rooms):
    """平日・2 名：1 人あたり 16,500 円 × 2"""
    assert night_price(rooms["WA8"], date(2026, 12, 23), 2, 1) == 33_000


def test_holiday_eve(rooms):
    """休前日：土曜（12/26）と祝日の前日（1/10）"""
    assert day_type(date(2026, 12, 26)) == "holiday_eve"
    assert day_type(date(2027, 1, 10)) == "holiday_eve"
    assert night_price(rooms["WA8"], date(2026, 12, 26), 2, 1) == 41_800


def test_persons(rooms):
    """1 名利用は 1 人あたり 5,500 円を加算、3 名以上は 1 人あたり 1,100 円引き"""
    assert night_price(rooms["WA8"], date(2026, 12, 23), 1, 1) == 22_000
    assert night_price(rooms["WA8"], date(2026, 12, 23), 3, 1) == 46_200


def test_long_stay(rooms):
    """連泊割：2 泊目からは 1 人あたり 1,100 円引き"""
    assert stay_price(rooms["WA8"], date(2026, 12, 23), date(2026, 12, 25), 2) == 33_000 + 30_800


def test_peak_days(rooms):
    """特定日（12/30〜1/2）は特定日の料金"""
    assert day_type(date(2026, 12, 31)) == "peak"
    assert night_price(rooms["ROT"], date(2026, 12, 31), 2, 1) == 79_200
