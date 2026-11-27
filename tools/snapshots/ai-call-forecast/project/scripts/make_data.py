"""合成データ：サンプル通販 お客様センター（架空）の 30 分ごとの入電数（2024-11-01〜2026-10-31）

受付は毎日 9:00〜21:00（30 分 × 24 コマ）。日の入電数は、伸び・曜日・季節・祝日と年末年始（休みの日は少なく、明けの日は多い）・
月初（請求の案内）と月末・キャンペーン（3 日間）で動く。1 日の中の形は平日（朝 10 時の山）と土日祝（昼すぎの山）で違う。
コマごとの数はポアソン分布でばらつかせる。会社も数字もすべて架空。乱数の種は固定（何度作っても同じ）
"""
from pathlib import Path

import holidays
import numpy as np
import pandas as pd

OUT = Path("data")
rng = np.random.default_rng(20261101)
DAYS = pd.date_range("2024-11-01", "2026-10-31", freq="D")
JP = holidays.Japan(years=range(2024, 2028), language="ja")  # 祝日（振替休日を含む）
YEAR_END = [(12, 29), (12, 30), (12, 31), (1, 1), (1, 2), (1, 3)]
WEEK = [1.24, 1.06, 1.00, 0.98, 1.02, 0.80, 0.70]  # 月〜日
CAMPAIGNS = [
    ("2024-11-29", "ブラックフライデー"), ("2025-03-14", "春の大感謝祭"), ("2025-06-20", "夏のセール"),
    ("2025-09-12", "秋のセール"), ("2025-11-28", "ブラックフライデー"), ("2026-03-13", "春の大感謝祭"),
    ("2026-06-19", "夏のセール"), ("2026-09-11", "秋のセール"), ("2026-11-27", "ブラックフライデー"),  # 11 月は予定
]


def off(d):
    return d.day_of_week >= 5 or d in JP or (d.month, d.day) in YEAR_END


def day_level(d, camp):
    """その日の入電数の期待値"""
    f = 1900 * (1 + 0.08 * (d - DAYS[0]).days / 365) * (1 + 0.06 * np.cos(2 * np.pi * (d.day_of_year - 350) / 365.25))
    if (d.month, d.day) in YEAR_END:
        f *= 0.45
    elif d in JP:
        f *= 0.62  # 祝日は日曜より少し少ない
    else:
        f *= WEEK[d.day_of_week]
        prev = d - pd.Timedelta(days=1)
        if prev in JP or (prev.month, prev.day) in YEAR_END:
            f *= 1.25  # 祝日・年末年始の明けは問い合わせがたまっている
    if d.day <= 3:
        f *= 1.15  # 月初：請求の案内
    if d.day >= d.days_in_month - 1:
        f *= 1.07  # 月末：締め
    f *= camp.get(d, 1.0)
    return f * np.exp(rng.normal(0, 0.05))


def profile(is_off):
    """1 日の中の割合（24 コマ）：平日は朝 10 時の山と昼休みのへこみ、土日祝は昼すぎの山"""
    h = 9.25 + 0.5 * np.arange(24)
    if is_off:
        w = 0.8 * np.exp(-(((h - 13.5) / 2.2) ** 2) / 2) + 0.25 * np.exp(-(((h - 10.5) / 0.9) ** 2) / 2) + 0.12
    else:
        w = 0.75 * np.exp(-(((h - 10.25) / 0.75) ** 2) / 2) + 0.6 * np.exp(-(((h - 14.5) / 2.5) ** 2) / 2) + 0.15
        w[(h > 12) & (h < 13)] *= 0.8
    return w / w.sum()


def main():
    OUT.mkdir(exist_ok=True)
    camp = {}
    for start, _ in CAMPAIGNS:
        for k, x in enumerate((1.45, 1.28, 1.12)):
            camp[pd.Timestamp(start) + pd.Timedelta(days=k)] = x
    rows = []
    for d in DAYS:
        n = rng.poisson(day_level(d, camp) * profile(off(d)))
        rows += [(d + pd.Timedelta(minutes=540 + 30 * i), int(c)) for i, c in enumerate(n)]
    df = pd.DataFrame(rows, columns=["ds", "calls"])
    df.to_csv(OUT / "calls_30min.csv", index=False, date_format="%Y-%m-%d %H:%M")
    pd.DataFrame(CAMPAIGNS, columns=["start", "name"]).to_csv(OUT / "campaigns.csv", index=False)
    day = df.groupby(df.ds.dt.normalize()).calls.sum()
    wk = df[[not off(d) for d in df.ds.dt.normalize()]]
    peak = wk.groupby(wk.ds.dt.strftime("%H:%M")).calls.mean()
    print(f"{len(DAYS)} 日 × 24 コマ = {len(df):,} 行（{df.ds.min():%Y-%m-%d} 〜 {df.ds.max():%Y-%m-%d}）")
    print(f"入電 合計 {df.calls.sum():,} 件・1 日 平均 {day.mean():,.0f} 件（{day.min():,}〜{day.max():,} 件）")
    print(f"平日の 30 分ごとの平均：いちばん多いのは {peak.idxmax()}（{peak.max():.0f} 件）、少ないのは {peak.idxmin()}（{peak.min():.0f} 件）")
    print(f"祝日 {sum(1 for d in DAYS if d in JP)} 日・年末年始 {sum(1 for d in DAYS if (d.month, d.day) in YEAR_END)} 日・キャンペーン {len(CAMPAIGNS)} 回（11 月の予定を含む）")
    for p in sorted(OUT.glob("*.csv")):
        print(f"  {p.as_posix():22} {sum(1 for _ in open(p, encoding='utf-8')) - 1:>6,} 行")


if __name__ == "__main__":
    main()
