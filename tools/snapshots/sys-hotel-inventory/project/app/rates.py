"""料金：客室タイプ × 宿泊日の種類（平日・休前日・特定日）× 人数、連泊割"""
from datetime import date, timedelta

from .models import RoomType

HOLIDAYS = {date(2026, 11, 23), date(2027, 1, 1), date(2027, 1, 11)}  # 祝日（この期間の分）
PEAK_DAYS = {date(2026, 12, 30), date(2026, 12, 31), date(2027, 1, 1), date(2027, 1, 2)}  # 特定日（年末年始）
SINGLE_EXTRA = 5_500  # 1 名利用は 1 人あたり加算
GROUP_DISCOUNT = 1_100  # 3 名以上は 1 人あたり割引
LONG_STAY = 1_100  # 連泊割：2 泊目以降は 1 人あたり割引


def nights(check_in: date, check_out: date) -> list[date]:
    """泊まる夜（check_out の日の夜は含まない）"""
    return [check_in + timedelta(days=i) for i in range((check_out - check_in).days)]


def day_type(day: date) -> str:
    if day in PEAK_DAYS:
        return "peak"
    if day.weekday() == 5 or day + timedelta(days=1) in HOLIDAYS:
        return "holiday_eve"
    return "weekday"


def night_price(rt: RoomType, day: date, adults: int, nth: int) -> int:
    """1 室・1 泊の料金（税込）：1 人あたりの料金 × 人数。nth は何泊目か"""
    per = {"weekday": rt.price_weekday, "holiday_eve": rt.price_holiday_eve, "peak": rt.price_peak}[day_type(day)]
    if adults == 1:
        per += SINGLE_EXTRA
    elif adults >= 3:
        per -= GROUP_DISCOUNT
    if nth >= 2:
        per -= LONG_STAY
    return per * adults


def stay_price(rt: RoomType, check_in: date, check_out: date, adults: int) -> int:
    return sum(night_price(rt, d, adults, i + 1) for i, d in enumerate(nights(check_in, check_out)))
