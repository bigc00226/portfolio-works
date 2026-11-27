"""入力データとカレンダー（祝日・年末年始・月初と月末・キャンペーン）"""
from pathlib import Path

import holidays
import pandas as pd

DATA = Path("data")
WEEK = "月火水木金土日"
YEAR_END = [(12, 29), (12, 30), (12, 31), (1, 1), (1, 2), (1, 3)]


def load():
    """30 分ごとの入電数（ds, calls）"""
    return pd.read_csv(DATA / "calls_30min.csv", parse_dates=["ds"])


def daily(df):
    """日ごとの合計（Prophet の ds, y）"""
    return df.groupby(df.ds.dt.normalize()).calls.sum().rename_axis("ds").reset_index(name="y")


def jp_holidays(years):
    return holidays.Japan(years=years, language="ja")


def is_off(d, jp):
    """土日・祝日・年末年始（休日の形の日）"""
    return d.day_of_week >= 5 or d in jp or (d.month, d.day) in YEAR_END


def day_name(d, jp):
    return jp.get(d) or ("年末年始" if (d.month, d.day) in YEAR_END else "")


def campaigns():
    return pd.read_csv(DATA / "campaigns.csv", parse_dates=["start"])


def regressors(days):
    """日ごとの説明変数：キャンペーン（3 日間で 1.0 → 0.6 → 0.3）・月初（1〜3 日）・月末（最後の 2 日）"""
    days = pd.DatetimeIndex(days)
    camp = pd.Series(0.0, index=days)
    for s in campaigns().start:
        for k, w in enumerate((1.0, 0.6, 0.3)):
            if s + pd.Timedelta(days=k) in camp.index:
                camp[s + pd.Timedelta(days=k)] = w
    return pd.DataFrame({
        "ds": days,
        "campaign": camp.to_numpy(),
        "month_start": (days.day <= 3).astype(float),
        "month_end": (days.day >= days.days_in_month - 1).astype(float),
    })
