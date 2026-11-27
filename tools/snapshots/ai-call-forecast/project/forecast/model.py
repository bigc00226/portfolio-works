"""日ごとの入電数の予測（Prophet）と、30 分ごとへの割り振り"""
import logging

import cmdstanpy
import pandas as pd
from prophet import Prophet

from . import data

cmdstanpy.disable_logging()  # 学習ごとの INFO（Chain [1] start processing …）を出さない
logging.getLogger("prophet").setLevel(logging.ERROR)  # 学習の期間が 2 年に少し足りないときの注意を出さない
REGRESSORS = ["campaign", "month_start", "month_end"]


def holiday_frame(years):
    """祝日（翌日の反動も）と年末年始（12/29〜1/5）を Prophet の holidays に"""
    jp = data.jp_holidays(years)
    rows = [{"holiday": "祝日", "ds": pd.Timestamp(d), "lower_window": 0, "upper_window": 1} for d in jp]
    rows += [{"holiday": "年末年始", "ds": pd.Timestamp(y, 12, 29), "lower_window": 0, "upper_window": 7} for y in years]
    return pd.DataFrame(rows)


def fit(train):
    """train：日ごとの ds, y"""
    years = range(train.ds.dt.year.min(), train.ds.dt.year.max() + 2)
    m = Prophet(seasonality_mode="multiplicative", yearly_seasonality=6, weekly_seasonality=True, daily_seasonality=False, holidays=holiday_frame(years))
    for r in REGRESSORS:
        m.add_regressor(r)
    return m.fit(train.merge(data.regressors(train.ds)))


def predict(m, days):
    """日ごとの予測（ds, yhat）"""
    fc = m.predict(data.regressors(days))
    return fc[["ds", "yhat"]].assign(yhat=fc.yhat.clip(lower=0))


def shares(train):
    """1 日の中の割合（30 分ごと）：平日と、土日・祝日・年末年始（休日）で分けて平均する"""
    jp = data.jp_holidays(range(train.ds.dt.year.min(), train.ds.dt.year.max() + 1))
    t = train.assign(day=train.ds.dt.normalize(), slot=train.ds.dt.strftime("%H:%M"))
    t["kind"] = t.day.map(lambda d: "休日" if data.is_off(d, jp) else "平日")
    t["share"] = t.calls / t.groupby("day").calls.transform("sum")
    return t.groupby(["kind", "slot"]).share.mean().unstack(level=0)


def spread(daily_fc, sh):
    """日の予測 × その日の種類の割合 → 30 分ごとの予測（ds, forecast）"""
    jp = data.jp_holidays(range(daily_fc.ds.dt.year.min(), daily_fc.ds.dt.year.max() + 1))
    rows = []
    for d, y in zip(daily_fc.ds, daily_fc.yhat):
        col = sh["休日" if data.is_off(d, jp) else "平日"]
        rows += [(d + pd.Timedelta(f"{slot}:00"), y * s) for slot, s in col.items()]
    return pd.DataFrame(rows, columns=["ds", "forecast"])
