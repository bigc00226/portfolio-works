"""SHAP：モデルがその会員を「解約しそう」とした理由（木のモデルの log-odds への寄与）"""
import numpy as np
import shap

LABELS = {
    "tenure_m": "継続月数", "is_premium": "プレミアム", "is_annual": "年額プラン", "annual_renewal_30d": "年額の更新が近い", "from_ad": "広告から入会",
    "from_referral": "紹介で入会", "on_promo": "キャンペーン中", "promo_ends_30d": "キャンペーンがまもなく終了",
    "minutes_4w": "直近 4 週の視聴分", "active_weeks_4w": "直近 4 週で見た週", "sessions_4w": "直近 4 週の視聴回数",
    "trend_4w": "視聴の増減（前の 8 週比）", "weeks_since_last": "最後の視聴から", "support_90d": "問い合わせ（90 日）",
    "support_playback_90d": "再生の不具合の問い合わせ", "payfail_90d": "支払いの失敗（90 日）",
    "payfail_open": "支払いの失敗が未解決", "cancel_visits_30d": "解約ページの閲覧（30 日）",
}
FORMAT = {
    "tenure_m": "継続 {:.0f} か月", "minutes_4w": "直近 4 週の視聴 {:.0f} 分", "active_weeks_4w": "直近 4 週で見たのは {:.0f} 週",
    "sessions_4w": "直近 4 週の視聴 {:.0f} 回", "trend_4w": "視聴が前の 8 週の {:.0%}", "weeks_since_last": "最後の視聴から {:.0f} 週",
    "support_90d": "問い合わせ {:.0f} 件（90 日）", "support_playback_90d": "再生の不具合の問い合わせ {:.0f} 件",
    "payfail_90d": "支払いの失敗 {:.0f} 回（90 日）", "cancel_visits_30d": "解約ページを {:.0f} 回見た（30 日）",
}


def tree_of(model):
    """校正したモデルなら中の HistGradientBoosting（校正は確率の順を変えないので、理由は木のモデルで見る）"""
    if hasattr(model, "calibrated_classifiers_"):
        return model.calibrated_classifiers_[0].estimator.estimator
    return model


def values(model, X):
    return shap.TreeExplainer(tree_of(model))(X).values


def global_importance(model, X, n=2000):
    """平均 |SHAP|（大きい順）"""
    sv = values(model, X.sample(min(n, len(X)), random_state=0))
    imp = np.abs(sv).mean(0)
    return [(X.columns[i], float(imp[i])) for i in np.argsort(-imp)]


def describe(name, v):
    return FORMAT[name].format(v) if name in FORMAT else LABELS[name]


def reasons(sv_row, x_row, k=3):
    """解約の方向に効いた上位 k 個の説明（0/1 の特徴量は、当てはまるときだけ）"""
    top = [i for i in np.argsort(-sv_row) if sv_row[i] > 0 and (x_row.index[i] in FORMAT or x_row.iloc[i])]
    return [describe(x_row.index[i], x_row.iloc[i]) for i in top[:k]]
