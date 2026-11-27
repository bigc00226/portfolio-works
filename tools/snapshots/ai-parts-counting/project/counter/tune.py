"""数え方のしきい値を検証で選ぶ：自信（conf）と NMS の重なり（iou）の組み合わせごとに、正解と全部合ったトレイを数える
python -m counter.tune"""
from pathlib import Path

import numpy as np
import torch
from ultralytics import YOLO

from .count import count
from .evaluate import truth

ROOT = Path(__file__).resolve().parents[1]
CONFS = [0.3, 0.4, 0.5, 0.6]
IOUS = [0.4, 0.5, 0.6, 0.7]


def main():
    torch.set_num_threads(3)
    model = YOLO(ROOT / "models" / "counter.pt")
    imgs = sorted((ROOT / "data" / "images" / "val").glob("*.jpg"))
    want = np.array([truth(ROOT / "data" / "labels" / "val" / f"{p.stem}.txt") for p in imgs])
    print(f"検証（1 番ライン）{len(imgs)} トレイ：全部合ったトレイの数（1 トレイあたりのずれ）")
    print("  conf＼iou" + "".join(f"{i:>13}" for i in IOUS))
    best = None
    for c in CONFS:
        cells = []
        for i in IOUS:
            got = np.array(count(model, [str(p) for p in imgs], conf=c, iou=i)[0])
            ok, err = int((got == want).all(1).sum()), float(np.abs(got - want).sum(1).mean())
            cells.append(f"{ok:>6}（{err:.2f}）")
            if best is None or (ok, -err) > (best[0], -best[1]):
                best = (ok, err, c, i)
        print(f"  {c:<10}" + "".join(cells), flush=True)
    ok, err, c, i = best
    print(f"→ いちばん良い組み合わせ：conf {c}・iou {i}（全部合ったトレイ {ok}/{len(imgs)}、1 トレイあたりのずれ {err:.2f} 個）")


if __name__ == "__main__":
    main()
