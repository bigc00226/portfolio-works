"""評価：正解率・混同行列・等級ごとの再現率・果実ごと（4 枚の確率の平均）"""
import argparse
import json
import unicodedata
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader

from . import data, model, split

ROOT = Path(__file__).resolve().parents[1]


@torch.no_grad()
def predict(net, rows):
    net.eval()
    dl = DataLoader(data.Fruits(rows, data.EVAL_TF), batch_size=64)
    return torch.cat([net(x).softmax(1) for x, _ in dl]).numpy()


def run(net, rows):
    p = predict(net, rows)
    y = np.array([data.GRADES.index(r["grade"]) for r in rows])
    k = len(data.GRADES)
    cm = np.zeros((k, k), int)
    np.add.at(cm, (y, p.argmax(1)), 1)
    fids, inv = np.unique([r["fruit_id"] for r in rows], return_inverse=True)
    pf = np.zeros((len(fids), k))
    np.add.at(pf, inv, p)
    yf = np.zeros(len(fids), int)
    yf[inv] = y
    return {"n": len(rows), "fruits": len(fids), "acc": float(np.mean(p.argmax(1) == y)),
            "fruit_acc": float(np.mean(pf.argmax(1) == yf)), "cm": cm.tolist(),
            "recall": (cm.diagonal() / cm.sum(1).clip(1)).tolist(), "precision": (cm.diagonal() / cm.sum(0).clip(1)).tolist(),
            "p": p.round(4).tolist()}


def cell(s, width):
    """全角は 2 文字分として右寄せ"""
    w = sum(2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in s)
    return " " * max(0, width - w) + s


def show(r, label):
    out = [f"{label}  {r['n']:,} 枚（{r['fruits']} 果）  正解率 {r['acc']:.1%}  果実ごと（4 枚の平均）{r['fruit_acc']:.1%}",
           "  正解＼予測" + "".join(cell(g, 8) for g in data.GRADES) + cell("再現率", 10)]
    for i, g in enumerate(data.GRADES):
        out.append("  " + cell(g, 6) + "    " + "".join(cell(f"{v}", 8) for v in r["cm"][i]) + cell(f"{r['recall'][i]:.1%}", 10))
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--split", choices=["val", "test"], default="test")
    args = ap.parse_args()
    torch.set_num_threads(3)
    net = model.load(ROOT / "models" / "resnet18.pt")
    if args.split == "test":
        rows, label = data.load_labels(split.TEST_DAYS), "テスト（11/4 の朝の果実）"
    else:
        rows, label = split.split(data.load_labels(split.TRAIN_DAYS))[1], "検証"
    r = run(net, rows)
    print(show(r, label))
    json.dump({**r, "images": [x["image"] for x in rows]}, open(ROOT / "reports" / f"eval_{args.split}.json", "w"), ensure_ascii=False)


if __name__ == "__main__":
    main()
