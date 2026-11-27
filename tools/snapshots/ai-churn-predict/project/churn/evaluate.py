"""評価：解約は全体の 5% ほど。正解率ではなく、確率の高い順に並べたとき上位に解約者をどれだけ集められるかで見る"""
import numpy as np
from sklearn.metrics import average_precision_score, brier_score_loss


def recall_at_top(y, p, frac=0.10):
    """確率の高い順に上位 frac（施策を出せる人数）に入った解約者の割合"""
    y, p = np.asarray(y), np.asarray(p)
    top = np.argsort(-p, kind="stable")[: int(round(len(p) * frac))]
    return y[top].sum() / y.sum()


def report(y, p):
    y, p = np.asarray(y), np.asarray(p)
    return {
        "n": len(y), "churners": int(y.sum()), "churn_rate": y.mean(),
        "pr_auc": average_precision_score(y, p),  # 適合率-再現率曲線の下の面積（ランダムなら解約率と同じ）
        "recall_top10": recall_at_top(y, p),
        "brier": brier_score_loss(y, p), "mean_p": p.mean(),
    }


def show(r):
    return (f"テスト {r['n']:,} 人（解約 {r['churners']} 人・{r['churn_rate']:.1%}）\n"
            f"  PR-AUC {r['pr_auc']:.3f}（ランダムなら {r['churn_rate']:.3f}）  上位 10% の再現率 {r['recall_top10']:.1%}")


def gains(y, p, points=40):
    """上位から順に連絡したとき、連絡した割合 → 見つけた解約者の割合"""
    y = np.asarray(y)[np.argsort(-np.asarray(p), kind="stable")]
    share = np.linspace(0, 1, points + 1)
    return [[float(x), float(y[: int(round(len(y) * x))].sum() / y.sum())] for x in share]


def calibration(y, p, bins=10):
    """確率の順に 10 等分して、予測した確率の平均と実際の解約率"""
    y, p = np.asarray(y), np.asarray(p)
    order = np.argsort(p, kind="stable")
    return [[float(p[i].mean()), float(y[i].mean())] for i in np.array_split(order, bins)]
