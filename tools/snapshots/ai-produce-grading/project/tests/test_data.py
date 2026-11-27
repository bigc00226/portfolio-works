import colorsys

import torch
from PIL import Image

from grading import data


def test_augmentation_keeps_the_red():
    """学習の水増しで、熟した赤の色相が変わらない（着色が等級の基準）"""
    img = Image.new("RGB", (256, 256), (173, 10, 18))
    mean, std = torch.tensor(data.MEAN)[:, None, None], torch.tensor(data.STD)[:, None, None]
    torch.manual_seed(0)
    for _ in range(20):
        r, g, b = (data.TRAIN_TF(img) * std + mean).clamp(0, 1).mean(dim=(1, 2)).tolist()
        h = colorsys.rgb_to_hsv(r, g, b)[0] * 360
        assert min(h, 360 - h) < 8, f"色相 {h:.0f} 度（赤は 357 度）"
