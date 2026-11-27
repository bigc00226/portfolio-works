"""データの読み込みと、時間で分ける学習・テスト"""
import pandas as pd

LABELLED = "data/applications.csv"
UNTIL = "2026-08-01"  # これより前の 2 か月をテスト、その前を学習に


def load(path=LABELLED):
    return pd.read_csv(path, parse_dates=["applied_at"])


def split(df, until=UNTIL, test_months=2):
    """時間で分ける：until の前の test_months か月がテスト、それより前が学習（未来のデータで学習しない）"""
    end = pd.Timestamp(until)
    start = end - pd.DateOffset(months=test_months)
    return df[df.applied_at < start], df[(df.applied_at >= start) & (df.applied_at < end)]


def labelled_until(today, lag_days=45):
    """結果が確定しているのは申込の約 45 日後まで → 使えるのはこの日（月の初め）より前"""
    return (pd.Timestamp(today) - pd.Timedelta(days=lag_days)).to_period("M").start_time.strftime("%Y-%m-%d")
