"""数える：YOLO の枠を部品ごとに数え、部品セットの入り数と比べる"""
import numpy as np

from . import CLASSES, IMGSZ

CONF = 0.3                  # 検証で選んだ（python -m counter.tune）：これより自信の低い枠は数えない
IOU = 0.5                   # 検証で選んだ：同じ種類でこれ以上重なった枠だけ 1 つに（重なって置かれた部品を 1 個にしない）


def count(model, images, conf=CONF, iou=IOU):
    """画像ごとの部品の数（CLASSES の順）と、Ultralytics の結果"""
    res = model.predict(images, imgsz=IMGSZ, conf=conf, iou=iou, device="cpu", verbose=False)
    return [np.bincount(r.boxes.cls.int().numpy(), minlength=len(CLASSES)) for r in res], res


def compare(found, expected):
    """部品セットの入り数と比べる：部品ごとの差（数えた − 入り数）と、全部合っていれば OK"""
    diff = {c: int(found[i]) - expected[c] for i, c in enumerate(CLASSES)}
    return {"diff": diff, "ok": all(v == 0 for v in diff.values())}
