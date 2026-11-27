"""開館日の計算（休館日は館ごとの ClosedDay）"""
from datetime import date, timedelta

from .models import Branch, ClosedDay


def closed_days(branch: Branch, start: date, end: date) -> set[date]:
    return set(ClosedDay.objects.filter(branch=branch, date__range=(start, end)).values_list("date", flat=True))


def next_open_day(branch: Branch, day: date) -> date:
    """day が休館日なら、次の開館日（返却期限）"""
    closed = closed_days(branch, day, day + timedelta(days=31))
    while day in closed:
        day += timedelta(days=1)
    return day


def add_open_days(branch: Branch, start: date, days: int) -> date:
    """start の翌日から数えて、開館日で days 日目（休館日は数えない）"""
    closed = closed_days(branch, start, start + timedelta(days=days * 2 + 31))
    day, n = start, 0
    while n < days:
        day += timedelta(days=1)
        if day not in closed:
            n += 1
    return day
