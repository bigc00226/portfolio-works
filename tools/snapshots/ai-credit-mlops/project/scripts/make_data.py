"""合成データ：EC の後払いの申込と、支払いの結果（自主開発のデモ用。すべて架空、乱数の種は固定）

    python scripts/make_data.py

data/applications.csv  2025-10-01〜2026-09-30 の申込と結果（defaulted：支払期限から 30 日たっても未払い）
                       データ基盤からの書き出しの形：年収は万円
data/production.csv    2026-11-01〜11-14 の本番の申込。チェックアウトの形（年収も円）で、結果はまだない
2026-07 から、新しい加盟店（ゲーム・ホビー）のキャンペーンで若い申込者が増えている
"""
from pathlib import Path

import numpy as np
import pandas as pd

JOBS = ["正社員", "契約・派遣", "パート・アルバイト", "自営業", "学生", "年金・その他"]
CATS = ["家電", "ファッション", "食品・日用品", "ゲーム・ホビー", "美容", "インテリア"]
rng = np.random.default_rng(20261115)


def campaign_share(day):
    """その日の申込のうち、キャンペーンから来た割合"""
    if day >= pd.Timestamp("2026-11-01"):
        return 0.45
    return 0.15 if day >= pd.Timestamp("2026-07-01") else 0.0


def applicants(start, end, per_day):
    days = pd.date_range(start, end)
    day = np.repeat(days.values, rng.poisson(per_day, len(days)))
    n = len(day)
    camp = rng.random(n) < np.array([campaign_share(pd.Timestamp(d)) for d in day])
    age = np.where(camp, rng.normal(24, 4, n), rng.normal(41, 12, n)).clip(18, 79).round()
    job = np.where(camp, rng.choice(6, n, p=[.25, .12, .25, .05, .30, .03]),
                   rng.choice(6, n, p=[.48, .12, .16, .09, .07, .08]))
    income = np.array([480, 330, 190, 420, 60, 230])[job] * np.exp(rng.normal(0, 0.45, n)) * np.where(age < 25, 0.75, 1)
    cat = np.where(camp, rng.choice(6, n, p=[.05, .08, .05, .75, .04, .03]),
                   rng.choice(6, n, p=[.16, .26, .24, .10, .14, .10]))
    amount = np.array([38000, 9000, 5000, 14000, 6000, 18000])[cat] * np.exp(rng.normal(0, 0.7, n))
    prior = np.where(camp, rng.poisson(0.3, n), rng.poisson(2.2, n))
    night = rng.random(n) < np.where(camp, 0.30, 0.10)
    hour = np.where(night, rng.integers(0, 5, n), rng.integers(5, 24, n))
    df = pd.DataFrame({
        "applied_at": pd.to_datetime(day) + pd.to_timedelta(hour * 3600 + rng.integers(0, 3600, n), unit="s"),
        "age": age.astype(int),
        "income_man": income.clip(10, 3000).round().astype(int),
        "employment": np.array(JOBS)[job],
        "category": np.array(CATS)[cat],
        "amount": amount.clip(500, 300000).round(-1).astype(int),
        "prior_orders": prior,
        "prior_late": rng.binomial(prior, 0.06),
        "night_order": night.astype(int),
        "same_address": (rng.random(n) < np.where(camp, 0.80, 0.92)).astype(int),
    }).sort_values("applied_at", ignore_index=True)
    df.insert(0, "application_id", [f"A{t:%y%m%d}-{i:05d}" for i, t in enumerate(df.applied_at)])
    df.insert(1, "customer_id", [f"C-{c:06d}" for c in rng.choice(900_000, len(df), replace=False) + 100_000])
    return df


def reapply(df, share=0.12):
    """同じ申込者がもう一度申し込む（別の注文）：申込者の項目はそのままで、注文は新しい"""
    df = df.copy()
    for i in rng.choice(np.arange(len(df) // 4, len(df)), int(len(df) * share), replace=False):
        j = rng.integers(0, i)
        for col in ["customer_id", "age", "income_man", "employment", "same_address"]:
            df.at[i, col] = df.at[j, col]
    return df


def default_prob(df):
    """未払いになる確率（データを作るための式。モデルには渡さない）"""
    job = df.employment.map(dict(zip(JOBS, [0, 0.25, 0.35, 0.3, 0.5, 0.4])))
    cat = df.category.map(dict(zip(CATS, [0.25, 0, -0.3, 0.45, 0.05, 0.1])))
    burden = np.minimum(df.amount / (df.income_man * 10_000 / 12 + 30_000), 2)  # 月の収入に対する注文金額
    first = df.prior_orders == 0
    z = (-3.4 + job + cat - 0.5 * np.log((df.income_man + 50) / 400) + 1.1 * burden
         + 0.4 * (df.age < 23) - 0.2 * (df.age >= 60)
         - 0.3 * np.log1p(df.prior_orders) + 0.8 * df.prior_late + 0.5 * df.night_order
         + 1.3 * ((df.same_address == 0) & first)  # 初めての利用で届け先が別（なりすましの疑い）
         + 0.6 * (first & (df.night_order == 1) & (df.category == "ゲーム・ホビー")))
    return 1 / (1 + np.exp(-z))


def main():
    Path("data").mkdir(exist_ok=True)
    hist = applicants("2025-10-01", "2026-09-30", 50)
    hist["defaulted"] = (rng.random(len(hist)) < default_prob(hist)).astype(int)
    hist.to_csv("data/applications.csv", index=False)
    prod = reapply(applicants("2026-11-01", "2026-11-14", 100))
    prod.insert(prod.columns.get_loc("income_man"), "annual_income", prod.pop("income_man") * 10_000)  # 円
    prod.to_csv("data/production.csv", index=False)

    new = hist.applied_at >= "2026-07-01"
    print(f"申込と結果：{len(hist):,} 件（{hist.applied_at.min():%Y-%m-%d}〜{hist.applied_at.max():%Y-%m-%d}）"
          f"未払い {hist.defaulted.mean():.1%}")
    print(f"  〜2026-06：{(~new).sum():,} 件 未払い {hist[~new].defaulted.mean():.1%}"
          f" ／ 2026-07〜（キャンペーンあり）：{new.sum():,} 件 未払い {hist[new].defaulted.mean():.1%}")
    print(f"本番の申込：{len(prod):,} 件（{prod.applied_at.min():%Y-%m-%d}〜{prod.applied_at.max():%m-%d}、年収は円）"
          f" 同じ申込者が 2 回以上：{prod.customer_id.duplicated(keep=False).sum():,} 件")


if __name__ == "__main__":
    main()
