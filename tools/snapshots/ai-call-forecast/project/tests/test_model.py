"""割合と検証（forecast/model.py・backtest.py）のテスト"""
import pandas as pd

from forecast import backtest, data, model


def test_shares_sum_to_one_for_each_kind_of_day():
    sh = model.shares(data.load())
    for kind in sh.columns:
        assert abs(sh[kind].sum() - 1) < 1e-9


def test_weekday_morning_peak_is_kept():
    """平日の割合は 10:00 がいちばん大きい（朝の山がならされていない）"""
    sh = model.shares(data.load())
    assert sh["平日"].idxmax() == "10:00"


def test_backtest_uses_only_the_past():
    df = data.load()
    for c in backtest.CUTOFFS:
        assert df[df.ds < c].ds.max() < c
    assert pd.Timestamp("2026-10-01") in backtest.CUTOFFS
