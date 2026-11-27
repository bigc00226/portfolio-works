"""評価の指標：AUC・KS・承認率・承認した中の未払い率"""
import numpy as np
from sklearn.metrics import roc_auc_score, roc_curve

THRESHOLD = 0.12  # PD がこれ未満なら承認、それ以外は保留（担当者が確認）


def ks(y, p):
    """KS：未払いの人とそうでない人の、スコアの累積分布の差の最大"""
    fpr, tpr, _ = roc_curve(y, p)
    return float(np.max(tpr - fpr))


def evaluate(y, p, threshold=THRESHOLD):
    y, p = np.asarray(y), np.asarray(p)
    ok = p < threshold
    return {
        "auc": float(roc_auc_score(y, p)),
        "ks": ks(y, p),
        "approval_rate": float(ok.mean()),
        "bad_rate_approved": float(y[ok].mean()),
        "bad_rate": float(y.mean()),
    }
