"""施策の対象：python -m churn.target [--cost 500] [--save 0.3]"""
import argparse
from pathlib import Path

import joblib
import pandas as pd

from . import data, explain, features, split, targeting

ROOT = Path(__file__).resolve().parents[1]


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--cost", type=int, default=targeting.OFFER_COST)
    ap.add_argument("--save", type=float, default=targeting.SAVE_RATE)
    a = ap.parse_args(argv)

    b = joblib.load(ROOT / "models" / "hgb.joblib")
    d = data.load()
    snap = features.snapshot(d, split.SCORE)
    X = snap[b["features"]]
    p = b["model"].predict_proba(X)[:, 1]
    sv = explain.values(b["model"], X)
    snap["p"] = p
    snap["reasons"] = [" / ".join(explain.reasons(s, x)) for s, (_, x) in zip(sv, X.iterrows())]
    t = targeting.choose(snap, p, b["months"], a.save, a.cost)

    recent = [int(features.snapshot(d, s).churn.sum()) for s in split.TEST]
    print(f"{split.SCORE:%Y-%m-%d} に契約中 {len(snap):,} 人  予測の解約数（確率の合計）{p.sum():,.0f} 人")
    print(f"  参考：実際の解約は 9 月 {recent[0]} 人・10 月 {recent[1]} 人")
    print(f"施策の期待値 = 解約確率 × LTV × 引き止め率 {a.save:.0%} − 費用 {a.cost} 円")
    print(f"対象 {len(t):,} 人（{len(t) / len(snap):.0%}）  期待値の合計 {t.value.sum():+,.0f} 円")
    for r in t.head(5).itertuples():
        print(f"  {r.member_id}  {r.plan:<7} 解約 {r.p:6.1%}  LTV {r.ltv:>7,.0f}  期待値 {r.value:>+7,.0f}  {r.reasons}")

    shap_cols = pd.DataFrame(sv, columns=[f"shap_{c}" for c in X.columns])
    out = pd.concat([snap[["member_id", "plan", "tenure_m", "p", "reasons", *b["features"]]], shap_cols], axis=1)
    out.to_csv(ROOT / "reports" / f"scored_{split.SCORE:%Y-%m-%d}.csv", index=False)


if __name__ == "__main__":
    main()
