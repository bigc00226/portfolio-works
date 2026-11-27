"""特徴量：車種・グレード・色・駆動（カテゴリー）、年式・走行距離・修復歴・車検の残り・取引した月"""
import numpy as np
import pandas as pd

LEVELS = {
    "model": ["コンパクト A", "コンパクト B", "軽 C", "ミニバン D", "ミニバン E", "SUV F", "セダン G", "ハイブリッド H"],
    "grade": ["標準", "上級"],
    "color": ["白パール", "黒", "シルバー", "その他"],
    "drive": ["2WD", "4WD"],
}
CATS = list(LEVELS)
FEATURES = [*CATS, "year", "mileage_km", "repaired", "inspection_months", "month"]
# 単調性：年式が新しいほど高い（+1）、走行距離が多いほど・修復歴があると安い（-1）、車検が残っているほど高い（+1）
MONOTONE = {"year": 1, "mileage_km": -1, "repaired": -1, "inspection_months": 1}


def frame(df):
    """モデルに入れる表（カテゴリーはいつも同じ並びの category 型。査定画面の 1 台でも同じになる）"""
    X = pd.DataFrame({c: pd.Categorical(df[c], categories=LEVELS[c]) for c in CATS}, index=df.index)
    for c in ("year", "mileage_km", "repaired", "inspection_months"):
        X[c] = df[c].astype(int)
    X["month"] = (df["date"].dt.year - 2024) * 12 + df["date"].dt.month - 1  # 2024-01 = 0（相場の動き）
    return X[FEATURES]


def target(df):
    """対数の価格（値下がりは掛け算で効くので、対数にすると誤差が車の値段によらない）"""
    return np.log(df["price"])
