"""Grad-CAM：モデルが画像のどこを見て等級を決めたか：python -m grading.gradcam → reports/gradcam.png"""
import json
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from . import data, model, split

ROOT = Path(__file__).resolve().parents[1]


class GradCAM:
    """layer4 の特徴（5×5 × 512）を、等級のスコアへの勾配の平均で重みづけして足す"""

    def __init__(self, net, layer):
        self.net = net.eval()
        layer.register_forward_hook(self._keep)

    def _keep(self, module, inputs, out):
        self.acts = out
        if out.requires_grad:
            out.register_hook(lambda g: setattr(self, "grads", g))

    def __call__(self, x, cls=None):
        logits = self.net(x)
        cls = logits.argmax(1) if cls is None else cls
        self.net.zero_grad()
        logits.gather(1, cls[:, None]).sum().backward()
        w = self.grads.mean(dim=(2, 3), keepdim=True)           # チャンネルごとの重み＝勾配の平均
        cam = torch.relu((w * self.acts).sum(1))                # 重みつきの和（プラスの所だけ）
        cam = cam / cam.amax(dim=(1, 2), keepdim=True).clamp_min(1e-8)
        return cam.detach(), logits.detach().softmax(1)


def upsample(cam, size=256):
    return F.interpolate(cam[:, None], size=(size, size), mode="bilinear", align_corners=False)[:, 0].numpy()


def heat(c):
    """0〜1 → 青・緑・黄・赤"""
    return np.stack([np.clip(1.5 - np.abs(4 * c - k), 0, 1) for k in (3, 2, 1)], -1)


def overlay(img, c, alpha=0.55):
    base = np.asarray(img.convert("RGB"), np.float32) / 255
    a = alpha * np.clip(c, 0, 1)[..., None]
    return Image.fromarray(((base * (1 - a) + heat(c) * a).clip(0, 1) * 255).astype(np.uint8))


def font(size):
    for p in ["C:/Windows/Fonts/YuGothM.ttc", "C:/Windows/Fonts/meiryo.ttc"]:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def main():
    torch.set_num_threads(3)
    net = model.load(ROOT / "models" / "resnet18.pt")
    gc = GradCAM(net, net.layer4)
    test = data.load_labels(split.TEST_DAYS)
    hits, total, by = 0, 0, {}
    for r in test:
        if r["defect"] == "none":
            continue
        mask = Image.open(data.DATA / "masks" / r["image"].replace(".jpg", ".png"))
        if not np.asarray(mask).any():                          # へたに隠れて写っていない
            continue
        img = Image.open(data.DATA / "images" / r["image"]).convert("RGB")
        cam, p = gc(data.EVAL_TF(img)[None])
        big = upsample(cam)[0]
        y, x = np.unravel_index(big.argmax(), big.shape)
        hit = bool(np.asarray(mask.filter(ImageFilter.MaxFilter(31)))[y, x] > 0)   # ±15 px
        hits, total = hits + hit, total + 1
        k = by.setdefault(r["defect"], [0, 0])
        k[0], k[1] = k[0] + hit, k[1] + 1
    name = {"mold": "かび", "bruise": "傷み"}
    print("Grad-CAM（layer4 の 5×5 を 256×256 に拡大・予測した等級について）")
    print(f"テストの傷み・かびが写った画像 {total} 枚：いちばん強い所が傷み・かびの上（±15 px） {hits} 枚（{hits / total:.1%}）")
    print("  " + "  ".join(f"{name[d]} {h}/{n}" for d, (h, n) in sorted(by.items())))
    # 見本：等級ごとに 2 枚（元の画像と重ねた画像）
    pick = []
    for g in data.GRADES:
        rows = [r for r in test if r["grade"] == g and r["view"] == "0"]
        rows.sort(key=lambda r: (r["defect"] == "none", r["fruit_id"]))
        pick += rows[:2]
    cell = 200
    sheet = Image.new("RGB", (len(pick) * (cell + 6) + 6, 2 * (cell + 6) + 40), (30, 30, 30))
    dr = ImageDraw.Draw(sheet)
    for i, r in enumerate(pick):
        img = Image.open(data.DATA / "images" / r["image"]).convert("RGB")
        cam, p = gc(data.EVAL_TF(img)[None])
        c = int(p.argmax())
        x0 = 6 + i * (cell + 6)
        sheet.paste(img.resize((cell, cell)), (x0, 6))
        sheet.paste(overlay(img, upsample(cam)[0]).resize((cell, cell)), (x0, cell + 12))
        dr.text((x0 + 2, 2 * cell + 16), f"正解 {r['grade']} → 予測 {data.GRADES[c]} {float(p[0, c]):.0%}", fill=(230, 230, 230), font=font(15))
    sheet.save(ROOT / "reports" / "gradcam.png")
    json.dump({"hits": hits, "total": total, "by": by}, open(ROOT / "reports" / "gradcam.json", "w"))
    print(f"→ reports/gradcam.png（{len(pick)} 枚）")


if __name__ == "__main__":
    main()
