"""数え方の評価：トレイの部品の数が正解と全部合った割合と、部品ごとの数え間違い：python -m counter.evaluate --split val"""
import argparse
import json
import unicodedata
from pathlib import Path

import numpy as np
import torch
from ultralytics import YOLO

from . import CLASSES, NAMES_JA
from .count import CONF, IOU, count

ROOT = Path(__file__).resolve().parents[1]
LINE = {"val": "検証（1 番ライン）", "test_a": "テスト A（1 番ライン）", "test_b": "テスト B（2 番ラインの照明）"}


def truth(path):
    return np.bincount([int(s.split()[0]) for s in open(path) if s.strip()], minlength=len(CLASSES))


def cell(s, width, right=True):
    w = sum(2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in s)
    return (" " * max(0, width - w) + s) if right else (s + " " * max(0, width - w))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--split", default="val", choices=list(LINE))
    args = ap.parse_args()
    torch.set_num_threads(3)
    model = YOLO(ROOT / "models" / "counter.pt")
    imgs = sorted((ROOT / "data" / "images" / args.split).glob("*.jpg"))
    want = np.array([truth(ROOT / "data" / "labels" / args.split / f"{p.stem}.txt") for p in imgs])
    got = np.array(count(model, [str(p) for p in imgs])[0])
    ok = (got == want).all(1)
    print(f"{LINE[args.split]}  {len(imgs)} トレイ（conf {CONF}・iou {IOU}）  全部合ったトレイ {ok.sum()}/{len(imgs)}（{ok.mean():.0%}）")
    print("  " + cell("部品", 12, False) + "".join(cell(h, 8) for h in ("正解", "数えた", "少なく", "多く")))
    for i, name in enumerate(NAMES_JA):
        d = got[:, i] - want[:, i]
        print("  " + cell(name, 12, False) + "".join(cell(str(v), 8) for v in (want[:, i].sum(), got[:, i].sum(), -d[d < 0].sum(), d[d > 0].sum())))
    worst = np.abs(got - want).sum(1).argsort()[::-1][:3]
    print("  ずれの大きいトレイ：" + "、".join(f"{imgs[k].stem}（" + " ".join(f"{NAMES_JA[i]}{got[k, i] - want[k, i]:+d}" for i in range(len(CLASSES)) if got[k, i] != want[k, i]) + "）" for k in worst))
    (ROOT / "reports").mkdir(exist_ok=True)
    json.dump({"split": args.split, "trays": len(imgs), "ok": int(ok.sum()), "conf": CONF, "iou": IOU,
               "want": want.sum(0).tolist(), "got": got.sum(0).tolist(),
               "under": [int(-np.minimum(got[:, i] - want[:, i], 0).sum()) for i in range(len(CLASSES))],
               "over": [int(np.maximum(got[:, i] - want[:, i], 0).sum()) for i in range(len(CLASSES))]},
              open(ROOT / "reports" / f"count_{args.split}.json", "w"))


if __name__ == "__main__":
    main()
