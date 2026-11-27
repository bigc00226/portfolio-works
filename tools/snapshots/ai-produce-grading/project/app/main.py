"""選果ラインの画面（FastAPI ＋ ONNX Runtime）：uvicorn app.main:app --port 4810

選果場の PC には PyTorch を入れない：前処理は Pillow と NumPy、推論は ONNX Runtime。
Grad-CAM は layer4 の特徴と最後の層の重みから（ResNet は平均プーリング → 全結合なので、勾配の平均＝全結合の重み ÷ 25）。
"""
import csv
import io
import json
import time
from pathlib import Path

import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
GRADES = ["秀", "優", "良", "規格外"]
LANES = {"秀": "レーン 1", "優": "レーン 2", "良": "レーン 3", "規格外": "加工用"}
IMG = 160
MEAN, STD = np.array([0.485, 0.456, 0.406], np.float32), np.array([0.229, 0.224, 0.225], np.float32)
CHECK = 0.6                                                    # 4 枚の平均の確率がこれ未満なら「要確認」（人が見る）

so = ort.SessionOptions()
so.intra_op_num_threads = 3
sess = ort.InferenceSession(str(ROOT / "models" / "grader.onnx"), so, providers=["CPUExecutionProvider"])
FC = np.load(ROOT / "models" / "fc_weight.npy")                # 4 等級 × 512
app = FastAPI(title="みほん選果場 選果ライン")
app.mount("/static", StaticFiles(directory=ROOT / "app" / "static"), name="static")
app.mount("/img", StaticFiles(directory=ROOT / "data" / "images"), name="img")
tpl = Jinja2Templates(directory=ROOT / "app" / "templates")


def line_fruits():
    """ラインに流れてくる果実（カメラの代わりに、合成画像の line の分を順に）"""
    fruits = {}
    for r in csv.DictReader(open(ROOT / "data" / "labels.csv", encoding="utf-8")):
        if r["day"] == "line":
            fruits.setdefault(r["fruit_id"], []).append(r["image"])
    return list(fruits.items())


LINE = line_fruits()
RESULTS = {}


def preprocess(img):
    """学習の EVAL_TF と同じ：160×160 に縮め、0〜1 にして ImageNet の平均・標準偏差で正規化"""
    x = np.asarray(img.convert("RGB").resize((IMG, IMG), Image.BILINEAR), np.float32) / 255
    return ((x - MEAN) / STD).transpose(2, 0, 1)


def grade(i):
    """i 番目の果実の 4 枚をまとめて推論し、確率の平均で等級を決める"""
    if i not in RESULTS:
        fid, names = LINE[i]
        x = np.stack([preprocess(Image.open(ROOT / "data" / "images" / n)) for n in names])
        t0 = time.perf_counter()
        prob, _ = sess.run(None, {"image": x})
        ms = (time.perf_counter() - t0) * 1000
        mean = prob.mean(0)
        g = GRADES[int(mean.argmax())]
        RESULTS[i] = {"no": i + 1, "fruit_id": fid, "grade": g, "p": float(mean.max()), "prob": mean.tolist(),
                      "check": bool(mean.max() < CHECK), "lane": "要確認" if mean.max() < CHECK else LANES[g], "ms": ms,
                      "views": [{"image": n, "grade": GRADES[int(p.argmax())], "p": float(p.max())} for n, p in zip(names, prob)]}
    return RESULTS[i]


def cam(name):
    """Grad-CAM（予測した等級）を画像に重ねた PNG"""
    img = Image.open(ROOT / "data" / "images" / name).convert("RGB")
    prob, feat = sess.run(None, {"image": preprocess(img)[None]})
    c = np.maximum(np.tensordot(FC[int(prob[0].argmax())], feat[0], axes=1), 0)
    c = c / max(float(c.max()), 1e-8)
    big = np.asarray(Image.fromarray(c.astype(np.float32), mode="F").resize(img.size, Image.BILINEAR))
    heat = np.stack([np.clip(1.5 - np.abs(4 * big - k), 0, 1) for k in (3, 2, 1)], -1)
    a = 0.55 * np.clip(big, 0, 1)[..., None]
    out = np.asarray(img, np.float32) / 255 * (1 - a) + heat * a
    buf = io.BytesIO()
    Image.fromarray((out.clip(0, 1) * 255).astype(np.uint8)).save(buf, "PNG")
    return buf.getvalue()


@app.get("/", response_class=HTMLResponse)
def line(request: Request, i: int = 0):
    i = max(0, min(i, len(LINE) - 1))
    done = [grade(k) for k in range(i + 1)]
    tally = {g: sum(1 for r in done if r["grade"] == g and not r["check"]) for g in GRADES}
    tally["要確認"] = sum(1 for r in done if r["check"])
    return tpl.TemplateResponse(request, "line.html", {"r": done[-1], "tally": tally, "recent": done[-2::-1][:7],
                                                      "grades": GRADES, "n": len(LINE), "i": i, "page": "line"})


@app.get("/eval", response_class=HTMLResponse)
def evaluation(request: Request):
    rep = {k: json.load(open(ROOT / "reports" / f"{k}.json", encoding="utf-8")) for k in ("eval_test", "gradcam", "export")}
    return tpl.TemplateResponse(request, "eval.html", {**rep, "grades": GRADES, "page": "eval"})


@app.get("/cam/{name}")
def cam_png(name: str):
    return Response(cam(name), media_type="image/png")


@app.get("/api/fruit/{i}")
def api_fruit(i: int):
    return grade(i)
