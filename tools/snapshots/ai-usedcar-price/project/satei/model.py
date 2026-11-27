"""LightGBM：対数の価格の中央値（査定額）と、10%・90% の分位点（予測区間）"""
import json
from pathlib import Path

import lightgbm as lgb
import numpy as np

from . import features

ROOT = Path(__file__).resolve().parents[1]
BASE = {"n_estimators": 400, "learning_rate": 0.05, "num_leaves": 31, "min_child_samples": 20, "verbose": -1, "random_state": 0}
MONO = [features.MONOTONE.get(f, 0) for f in features.FEATURES]


def params():
    """Optuna で選んだパラメーター（models/params.json）があれば、それを使う"""
    p = ROOT / "models" / "params.json"
    return {**BASE, **json.loads(p.read_text("utf-8"))} if p.exists() else dict(BASE)


def regressor(**kw):
    return lgb.LGBMRegressor(**params(), **kw)


class PriceModel:
    """mid：中央値、lo / hi：10% と 90% の分位点（どれも対数の価格）"""

    def fit(self, X, y, X_valid, y_valid):
        # 単調性の制約は査定額（中央値）に。LightGBM は分位点（quantile）には付けられない
        self.mid = regressor(monotone_constraints=MONO).fit(X, y)
        self.lo = regressor(objective="quantile", alpha=0.1).fit(X, y)
        self.hi = regressor(objective="quantile", alpha=0.9).fit(X, y)
        # 範囲の補正（conformal）：学習に出てこない車（検証）で 80% が入るように、上下に同じ幅だけ広げる
        e = np.maximum(self.lo.predict(X_valid) - y_valid, y_valid - self.hi.predict(X_valid))
        self.margin = float(np.quantile(e, min(1.0, 0.8 * (1 + 1 / len(e)))))
        return self

    def predict(self, X):
        """1 台ずつの査定額（中央値）と 10〜90% の範囲（円）。範囲が中央値を越えたら中央値にそろえる"""
        mid = self.mid.predict(X)
        lo = np.minimum(self.lo.predict(X) - self.margin, mid)
        hi = np.maximum(self.hi.predict(X) + self.margin, mid)
        return np.exp(mid), np.exp(lo), np.exp(hi)

    def contributions(self, X):
        """SHAP（LightGBM の pred_contrib＝TreeSHAP）：特徴量ごとの対数の価格への寄与と、基準（最後の列）"""
        return self.mid.booster_.predict(X, pred_contrib=True)
