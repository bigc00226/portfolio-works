"""学習（CPU・3 スレッド）：python -m counter.train"""
import argparse
import shutil
from pathlib import Path

import torch
from ultralytics import YOLO

from . import IMGSZ

ROOT = Path(__file__).resolve().parents[1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--epochs", type=int, default=15)
    args = ap.parse_args()
    torch.set_num_threads(3)
    model = YOLO("yolo11n.pt")                                  # COCO で学習済みの YOLO11n（Ultralytics・AGPL-3.0）
    model.train(data=str(ROOT / "data" / "tray.yaml"), imgsz=IMGSZ, epochs=args.epochs, batch=16, workers=0, device="cpu",
                flipud=0.5, project=str(ROOT / "runs"), name="train", exist_ok=True, plots=False, seed=0)
    (ROOT / "models").mkdir(exist_ok=True)
    shutil.copy(ROOT / "runs" / "train" / "weights" / "best.pt", ROOT / "models" / "counter.pt")
    print(f"→ models/counter.pt（imgsz {IMGSZ}）")


if __name__ == "__main__":
    main()
