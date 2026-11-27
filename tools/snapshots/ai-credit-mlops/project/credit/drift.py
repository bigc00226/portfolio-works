"""ドリフトの監視：PSI（Population Stability Index）

PSI = Σ（本番の割合 − 基準の割合）× ln（本番の割合 ÷ 基準の割合）
目安：0.1 未満は安定、0.1〜0.25 は注意、0.25 以上は大きな変化
"""
import numpy as np

EPS = 1e-4  # 0 件のビンで log が発散しないように


def edges(ref, bins=10):
    """ビンの境目は基準（学習データ）の分位点で決めて固定する。本番のデータで作り直さない"""
    return np.unique(np.quantile(ref, np.linspace(0, 1, bins + 1))[1:-1])


def shares(x, e):
    """境目 e で分けた割合（両端のビンは、基準の範囲の外まで含む）"""
    idx = np.searchsorted(e, np.asarray(x), side="right")
    return np.bincount(idx, minlength=len(e) + 1) / len(x)


def compare(ref, cur, bins=10):
    e = edges(ref, bins)
    p, q = np.clip(shares(ref, e), EPS, None), np.clip(shares(cur, e), EPS, None)
    return {"psi": float(np.sum((q - p) * np.log(q / p))), "edges": e.tolist(), "ref": p.tolist(), "cur": q.tolist()}


def psi(ref, cur, bins=10):
    return compare(ref, cur, bins)["psi"]
