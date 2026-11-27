"""全レビューに観点のラベルをつける（ダッシュボード用）：python -m absa.predict"""
import csv
import json
import time

from . import data, metrics
from . import model as M
from .evaluate import REPORTS
from .labels import LABELS


class Analyzer:
    """学習したモデルと、検証で選んだしきい値で、レビューに観点のラベルをつける"""

    def __init__(self):
        self.tok, self.net = M.load()
        self.th = json.loads((REPORTS / "eval.json").read_text(encoding="utf-8"))["threshold"]

    def probs(self, texts):
        return M.predict(self.net, self.tok, texts)

    def labels(self, texts):
        return metrics.decide(self.probs(texts), self.th)


def main():
    t0 = time.time()
    a, rows = Analyzer(), data.load()
    probs = a.probs([r.text for r in rows])
    with open(REPORTS / "predictions.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["review_id", "labels", *LABELS])
        for r, p in zip(rows, probs):
            w.writerow([r.review_id, " ".join(l for l, x in zip(LABELS, p) if x >= a.th), *[f"{x:.3f}" for x in p]])
    print(f"{len(rows)} 件にラベルをつけました（しきい値 {a.th}）  {time.time() - t0:.0f} 秒 → reports/predictions.csv")


if __name__ == "__main__":
    main()
