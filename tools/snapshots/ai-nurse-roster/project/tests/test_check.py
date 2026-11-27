"""チェック（roster/check.py）のテスト：1 人・数日の小さな勤務表で"""
from datetime import date, timedelta

from roster.check import violations
from roster.data import Nurse, Problem


def check(last, month):
    """11 月の最後の 5 日（last）に続く 12 月の勤務（month）について、その人の違反だけを返す"""
    days = [date(2026, 12, 1) + timedelta(days=i) for i in range(len(month))]
    p = Problem(days, [Nurse("N01", "一般", 0, 5)], {"N01": last}, offs=month.count("休"))
    return [v for v in violations(p, {"N01": month}) if v.startswith("N01")]


def test_a_valid_sequence_has_no_violations():
    assert check("日日休夜明", "休日日夜明休") == []


def test_night_on_the_last_day_of_last_month():
    """11/30 が夜勤なら 12/1 は明け"""
    assert check("日日日休夜", "日日休日日休") == ["N01 12/01（火） 日勤：前日が夜勤なので明けのはず"]


def test_off_after_ake_across_the_month():
    """11/30 が明けなら 12/1 は休み"""
    assert check("日日休夜明", "日日休日日休") == ["N01 12/01（火） 日勤：前日が明けなので休みのはず"]


def test_ake_needs_a_night_before_it():
    assert check("日日休日日", "明休日日休") == ["N01 12/01（火） 明け：前日が夜勤ではない"]


def test_six_days_in_a_row_across_the_month():
    """11/27〜11/30 の 4 日に続けて 12/1・12/2 も勤務 → 6 日連続"""
    assert check("休日日日日", "日日休日日休") == ["N01 11/27（金）〜12/02（水） 6 日連続の勤務（5 日まで）"]
