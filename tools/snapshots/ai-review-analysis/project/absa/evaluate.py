"""テストのデータで評価（しきい値は検証のデータで選ぶ）

    python -m absa.evaluate            観点ごとの F1：キーワードのベースラインと BERT
    python -m absa.evaluate --errors   見逃した例と、長さ別の再現率
"""
import json
import sys
from pathlib import Path

from . import baseline, data, metrics
from . import model as M
from .labels import ASPECTS

REPORTS = Path(__file__).resolve().parent.parent / "reports"


def main(errors=False):
    _, valid, test = data.split(data.load())
    tok, net = M.load()
    th = metrics.tune([r.labels for r in valid], M.predict(net, tok, [r.text for r in valid]))
    probs = M.predict(net, tok, [r.text for r in test])
    gold, pred = [r.labels for r in test], metrics.decide(probs, th)
    bert = metrics.report(gold, pred)
    base = metrics.report(gold, [baseline.predict(r.text) for r in test])
    print(f"テスト {len(test)} 件  しきい値 {th}（検証の {len(valid)} 件で選択）")
    print("  観点     キーワード    BERT   件数")
    for a in ASPECTS + ["全体"]:
        print(f"  {a:<4}     {base[a]['f1']:.3f}      {bert[a]['f1']:.3f}   {bert[a]['support']:>3}")
    REPORTS.mkdir(exist_ok=True)
    out = {"threshold": th, "test": len(test), "bert": bert, "keyword": base, "max_length": M.MAX_LEN}
    (REPORTS / "eval.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    if errors:
        show_errors(tok, test, gold, pred)


def show_errors(tok, test, gold, pred):
    n = [len(tok(r.text)["input_ids"]) for r in test]
    miss = [(r, n[i], sorted(gold[i] - pred[i])) for i, r in enumerate(test) if gold[i] - pred[i]]
    print(f"\n見逃し（正解にあるのに出なかったラベル）{sum(len(m[2]) for m in miss)} 個")
    for r, k, labs in sorted(miss, key=lambda m: -m[1])[:12]:
        print(f"  {r.review_id}  {k:>3} トークン  {' '.join(labs):<10} …{r.text[-24:]}")
    print("\n長さ別の再現率")
    for name, sel in (("64 トークン以下", [i for i in range(len(test)) if n[i] <= 64]),
                      ("65 トークン以上", [i for i in range(len(test)) if n[i] > 64])):
        tp, _, fn = metrics.counts([gold[i] for i in sel], [pred[i] for i in sel])
        print(f"  {name}  {len(sel):>3} 件  再現率 {tp / (tp + fn):.3f}（{tp}/{tp + fn}）")


if __name__ == "__main__":
    main(errors="--errors" in sys.argv)
