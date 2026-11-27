"""評価：観点ごとの F1（肯定・否定の 2 つのラベルをまとめて数える。極性の取り違えは誤検出 1 ＋ 見逃し 1）"""
from .labels import ASPECTS, LABELS


def decide(probs, th):
    """確率 → ラベルの集合（しきい値以上のもの）"""
    return [{l for l, p in zip(LABELS, ps) if p >= th} for ps in probs]


def counts(gold, pred, labels=LABELS):
    tp = fp = fn = 0
    keep = set(labels)
    for g, p in zip(gold, pred):
        g, p = g & keep, p & keep
        tp, fp, fn = tp + len(g & p), fp + len(p - g), fn + len(g - p)
    return tp, fp, fn


def f1(tp, fp, fn):
    return 2 * tp / (2 * tp + fp + fn) if tp + fp + fn else 1.0


def scores(tp, fp, fn):
    return {"f1": f1(tp, fp, fn), "precision": tp / (tp + fp) if tp + fp else 0.0,
            "recall": tp / (tp + fn) if tp + fn else 0.0, "support": tp + fn}


def report(gold, pred):
    """観点ごと ＋ 全体（12 ラベルをまとめた micro F1）"""
    out = {a: scores(*counts(gold, pred, [a + "+", a + "-"])) for a in ASPECTS}
    out["全体"] = scores(*counts(gold, pred))
    return out


def tune(gold, probs):
    """しきい値は検証のデータで選ぶ（全体の F1 がいちばん高いもの。同じなら 0.5 に近いほう）"""
    grid = [round(0.05 * k, 2) for k in range(2, 19)]
    return max(grid, key=lambda th: (round(f1(*counts(gold, decide(probs, th))), 6), -abs(th - 0.5)))
