"""データの読み込み：data/listings.csv（scripts/make_data.py が作った合成データ）"""
from pathlib import Path

import pandas as pd

DATA = Path(__file__).resolve().parents[1] / "data" / "listings.csv"


def load(path=DATA):
    return pd.read_csv(path, parse_dates=["date"])
