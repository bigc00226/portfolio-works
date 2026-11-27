"""時系列で分ける：学習 → 検証 → テスト（どれも月初のスナップショット）。未来のデータで学習しない"""
import pandas as pd

TRAIN = pd.date_range("2025-04-01", "2026-06-01", freq="MS")  # 15 か月
VALID = pd.date_range("2026-07-01", "2026-08-01", freq="MS")
TEST = pd.date_range("2026-09-01", "2026-10-01", freq="MS")   # 10/31 までに結果が出ている最後の月
SCORE = pd.Timestamp("2026-11-01")                             # 施策を出す月初（結果はまだない）


def split(table):
    at = table.snapshot
    return table[at.isin(TRAIN)], table[at.isin(VALID)], table[at.isin(TEST)]
