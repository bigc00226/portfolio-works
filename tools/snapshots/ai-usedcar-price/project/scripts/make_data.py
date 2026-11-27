"""合成データ：架空の車種の中古車の取引（業者オークションの落札と自社の買取）2024-01〜2026-10。

実在の車種・メーカー・店とは関係ありません。車 1 台ごとに車台番号（架空）があり、同じ車が 1〜4 回取引される
（乗り換えで手放される・再出品される）。価格（対数）は次の和：
  新車価格 ＋ グレード・色・駆動 − 年数による値下がり（車種ごとの速さ）− 走行距離による値下がり（10 万 km から急に）
  − 修復歴 ＋ 車検の残り ＋ 相場の動き（取引した月）＋ その車だけの状態（内装・タイヤ…データにない）＋ ばらつき

    python scripts/make_data.py        # data/listings.csv
"""
from pathlib import Path

import numpy as np
import pandas as pd

SEED = 20261110
OUT = Path(__file__).resolve().parents[1] / "data"
# 車種：新車価格（万円）・1 年あたりの値下がり・走行 1 万 km あたりの値下がり（どちらも対数）
MODELS = {
    "コンパクト A": (180, 0.115, 0.045), "コンパクト B": (165, 0.125, 0.050), "軽 C": (145, 0.095, 0.055),
    "ミニバン D": (320, 0.085, 0.035), "ミニバン E": (285, 0.100, 0.040), "SUV F": (340, 0.080, 0.032),
    "セダン G": (300, 0.140, 0.038), "ハイブリッド H": (260, 0.105, 0.030),
}
COLORS = {"白パール": 0.04, "黒": 0.02, "シルバー": -0.01, "その他": -0.04}
START = pd.Timestamp("2024-01-01")
MONTHS = 34  # 2024-01〜2026-10

rng = np.random.default_rng(SEED)


def market(month):
    """相場：2025 年の春に高く、その後は少しずつ落ち着く"""
    return 0.05 * np.exp(-(((month - 14) / 7) ** 2)) - 0.0006 * month


def main():
    OUT.mkdir(exist_ok=True)
    n = 9000
    names = list(MODELS)
    model = rng.choice(len(names), n, p=[0.17, 0.12, 0.2, 0.12, 0.08, 0.12, 0.07, 0.12])
    new_price, rate, per_10k = (np.array([MODELS[names[i]][j] for i in model]) for j in range(3))
    year = 2025 - np.minimum(rng.gamma(2.2, 2.3, n).astype(int), 13)          # 初度登録年（新しい車ほど多い）
    grade = rng.choice(["標準", "上級"], n, p=[0.65, 0.35])
    color = rng.choice(list(COLORS), n, p=[0.4, 0.2, 0.15, 0.25])
    four_wd = rng.random(n) < np.where(np.isin(model, [3, 4, 5]), 0.35, 0.12)
    km_per_year = np.exp(rng.normal(np.log(8500), 0.45, n))                   # 年に走る距離
    repaired = rng.random(n) < 0.06                                            # 修復歴
    condition = rng.normal(0, 0.07, n)                                         # その車だけの状態（データにない）

    rows = []
    for i in range(n):
        k = rng.choice([1, 2, 3, 4], p=[0.55, 0.25, 0.13, 0.07])              # 取引の回数
        month = rng.integers(0, MONTHS)
        for _ in range(k):
            if month >= MONTHS:
                break
            day = START + pd.DateOffset(months=int(month)) + pd.Timedelta(days=int(rng.integers(0, 28)))
            age = max(0.3, (day.year + (day.month - 0.5) / 12) - (year[i] + rng.uniform(0, 1)))
            km = int(round(km_per_year[i] * age * rng.uniform(0.9, 1.1), -2))
            inspection = int(rng.integers(0, 25))                              # 車検の残り（月）
            log_p = (np.log(new_price[i] * 10000) + 0.12 * (grade[i] == "上級") + COLORS[color[i]]
                     + (0.05 if model[i] in (3, 4, 5) else 0.02) * four_wd[i]
                     - rate[i] * age ** 0.9
                     - per_10k[i] * (km / 10000) ** 0.85 - 0.08 * max(0, km - 100000) / 50000
                     - 0.30 * repaired[i] + 0.003 * inspection + market(month)
                     + condition[i] + rng.normal(0, 0.05))
            rows.append((f"SMP-{i + 1:07d}", day, names[model[i]], grade[i], color[i], "4WD" if four_wd[i] else "2WD",
                         int(year[i]), km, int(repaired[i]), inspection, int(round(np.exp(log_p), -3))))
            month += rng.integers(2, 15)                                       # 次に売られるまで 2〜14 か月

    df = pd.DataFrame(rows, columns=["car_id", "date", "model", "grade", "color", "drive", "year", "mileage_km",
                                     "repaired", "inspection_months", "price"])
    df = df.sort_values(["date", "car_id"], kind="stable").reset_index(drop=True)
    df.insert(0, "listing_id", np.arange(1, len(df) + 1))
    df.to_csv(OUT / "listings.csv", index=False, date_format="%Y-%m-%d")

    print(f"取引 {len(df):,} 件・車 {df.car_id.nunique():,} 台（同じ車が 2 回以上：{(df.car_id.value_counts() > 1).sum():,} 台）")
    print(f"期間 {df.date.min():%Y-%m-%d}〜{df.date.max():%Y-%m-%d}  価格の中央値 {df.price.median() / 10000:,.1f} 万円")
    for name, g in df.groupby("model", sort=False):
        print(f"  {name:<8} {len(g):>5,} 件  中央値 {g.price.median() / 10000:6.1f} 万円  年式 {g.year.min()}〜{g.year.max()}")


if __name__ == "__main__":
    main()
