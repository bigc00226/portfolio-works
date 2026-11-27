"""ONNX に書き出し、ONNX Runtime（CPU）で同じ答えか・速さを確かめる：python -m grading.export"""
import json
import time
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch
from PIL import Image
from torch import nn

from . import data, model, split

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "models" / "grader.onnx"


class Grader(nn.Module):
    """選果場の PC 用：等級の確率と、Grad-CAM に使う layer4 の特徴を一緒に出す"""

    def __init__(self, net):
        super().__init__()
        self.net = net

    def forward(self, x):
        n = self.net
        f = n.layer4(n.layer3(n.layer2(n.layer1(n.maxpool(n.relu(n.bn1(n.conv1(x))))))))
        return n.fc(torch.flatten(n.avgpool(f), 1)).softmax(1), f


def median_ms(fn, reps=50):
    fn()
    ts = []
    for _ in range(reps):
        t0 = time.perf_counter()
        fn()
        ts.append(time.perf_counter() - t0)
    return float(np.median(ts)) * 1000


def main():
    torch.set_num_threads(3)
    net = model.load(ROOT / "models" / "resnet18.pt")
    g = Grader(net).eval()
    torch.onnx.export(g, torch.zeros(1, 3, data.IMG, data.IMG), OUT, input_names=["image"], output_names=["prob", "features"],
                      dynamic_axes={"image": {0: "n"}, "prob": {0: "n"}, "features": {0: "n"}}, opset_version=17)
    np.save(ROOT / "models" / "fc_weight.npy", net.fc.weight.detach().numpy())   # Grad-CAM 用（4 等級 × 512）
    print(f"→ models/grader.onnx（{OUT.stat().st_size / 1e6:.1f} MB）  image [n, 3, {data.IMG}, {data.IMG}] → prob [n, 4]・features [n, 512, 5, 5]")
    so = ort.SessionOptions()
    so.intra_op_num_threads = 3
    sess = ort.InferenceSession(str(OUT), so, providers=["CPUExecutionProvider"])
    rows = data.load_labels(split.TEST_DAYS)[:64]
    x = torch.stack([data.EVAL_TF(Image.open(data.DATA / "images" / r["image"]).convert("RGB")) for r in rows])
    with torch.no_grad():
        pt = g(x)[0].numpy()
    po = sess.run(["prob"], {"image": x.numpy()})[0]
    same = int((pt.argmax(1) == po.argmax(1)).sum())
    print(f"同じ答えか（テスト 64 枚）  確率の差の最大 {np.abs(pt - po).max():.1e}  等級の一致 {same}/64")
    with torch.no_grad():
        t_pt = median_ms(lambda: g(x[:1]))
    t_ort = median_ms(lambda: sess.run(None, {"image": x[:1].numpy()}))
    t_fruit = median_ms(lambda: sess.run(None, {"image": x[:4].numpy()}))
    print(f"1 枚（CPU 3 スレッド・50 回の中央値）  PyTorch {t_pt:.1f} ms  ONNX Runtime {t_ort:.1f} ms")
    print(f"1 果（4 枚まとめて）  ONNX Runtime {t_fruit:.1f} ms")
    json.dump({"mb": OUT.stat().st_size / 1e6, "torch_ms": t_pt, "ort_ms": t_ort, "fruit_ms": t_fruit, "same": same},
              open(ROOT / "reports" / "export.json", "w"))


if __name__ == "__main__":
    main()
