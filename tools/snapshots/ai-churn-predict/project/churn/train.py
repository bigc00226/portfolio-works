"""学習と評価：python -m churn.train --model logreg|hgb"""
import argparse
import json
import time
from pathlib import Path

import joblib
from sklearn.calibration import CalibratedClassifierCV
from sklearn.frozen import FrozenEstimator

from . import data, evaluate, explain, features, models, split

ROOT = Path(__file__).resolve().parents[1]
F = features.FEATURES


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", choices=["logreg", "hgb"], default="hgb")
    name = ap.parse_args(argv).model

    t0 = time.time()
    table = features.build(data.load(), [*split.TRAIN, *split.VALID, *split.TEST])
    train, valid, test = split.split(table)
    print(f"特徴量 {len(F)} 個 × {len(table):,} 行（{time.time() - t0:.1f} 秒）")
    for label, t in (("学習　", train), ("検証　", valid), ("テスト", test)):
        print(f"  {label}  {t.snapshot.min():%Y-%m}〜{t.snapshot.max():%Y-%m}  {len(t):>6,} 行  解約率 {t.churn.mean():.1%}")

    t0 = time.time()
    model = models.make(name).fit(train[F], train.churn)
    print(f"モデル {name}（学習 {time.time() - t0:.1f} 秒）")
    print(evaluate.show(evaluate.report(valid.churn, model.predict_proba(valid[F])[:, 1]), "検証　"))  # モデルはこちらで選ぶ
    if name == "hgb":
        # 確率の校正：学習に使っていない後の期間（検証）で、予測した確率を実際の解約率に合わせる
        model = CalibratedClassifierCV(FrozenEstimator(model), method="isotonic").fit(valid[F], valid.churn)

    p = model.predict_proba(test[F])[:, 1]
    r = evaluate.report(test.churn, p)
    print(evaluate.show(r, "テスト"))
    out = {"model": name, **r, "y": test.churn.tolist(), "p": p.round(5).tolist()}
    if name == "hgb":
        print(f"  予測の解約数 {p.sum():,.0f} 人（実際 {r['churners']} 人）  Brier {r['brier']:.4f}")
        out["p_raw"] = explain.tree_of(model).predict_proba(test[F])[:, 1].round(5).tolist()
        imp = explain.global_importance(model, test[F])
        print("SHAP（テストの平均 |SHAP|）上位 6")
        for f, v in imp[:6]:
            print(f"  {f:<22}{v:6.3f}  {explain.LABELS[f]}")
        out["shap"] = imp
    out["months"] = (1 / train.groupby("plan").churn.mean()).clip(upper=36).round(1).to_dict()  # 平均の残り月数
    for folder in ("models", "reports"):
        (ROOT / folder).mkdir(exist_ok=True)
    joblib.dump({"model": model, "features": F, "months": out["months"]}, ROOT / "models" / f"{name}.joblib")
    (ROOT / "reports" / f"eval_{name}.json").write_text(json.dumps(out, ensure_ascii=False, default=float), "utf-8")


if __name__ == "__main__":
    main()
