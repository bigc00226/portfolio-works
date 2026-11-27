"""水増し（学習のときの前処理）を確かめる画像：python -m grading.preview → reports/aug_preview.png"""
from pathlib import Path

import torch
from PIL import Image, ImageDraw

from . import data

ROOT = Path(__file__).resolve().parents[1]


def main(names=("F0002_0.jpg", "F0007_0.jpg", "F0016_0.jpg"), n=7, cell=128):
    torch.manual_seed(1)
    mean, std = torch.tensor(data.MEAN)[:, None, None], torch.tensor(data.STD)[:, None, None]
    sheet = Image.new("RGB", ((n + 1) * (cell + 4) + 4, len(names) * (cell + 4) + 4), (30, 30, 30))
    for i, name in enumerate(names):
        img = Image.open(data.DATA / "images" / name).convert("RGB")
        sheet.paste(img.resize((cell, cell)), (4, 4 + i * (cell + 4)))
        for k in range(n):
            x = data.TRAIN_TF(img) * std + mean                # 正規化を戻して画像に
            im = Image.fromarray((x.clamp(0, 1).permute(1, 2, 0).numpy() * 255).astype("uint8")).resize((cell, cell))
            sheet.paste(im, (4 + (k + 1) * (cell + 4), 4 + i * (cell + 4)))
    ImageDraw.Draw(sheet).rectangle([2, 2, cell + 5, sheet.height - 3], outline=(240, 240, 240), width=2)
    (ROOT / "reports").mkdir(exist_ok=True)
    sheet.save(ROOT / "reports" / "aug_preview.png")
    print(f"左端が元の画像、右の {n} 枚が学習で使う水増し → reports/aug_preview.png")


if __name__ == "__main__":
    main()
