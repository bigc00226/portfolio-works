"""検品ステーションの画面（FastAPI）：uvicorn app.main:app --port 4811

カメラの画像 → OpenCV でトレイを真上から見た形に → YOLO で数える → 部品セット A の入り数と比べる。
"""
import json
import time
from pathlib import Path

import cv2
import numpy as np
import torch
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from ultralytics import YOLO

from counter import CLASSES, NAMES_JA, SET_A, align
from counter.count import compare, count

ROOT = Path(__file__).resolve().parents[1]
COLORS = [(60, 180, 255), (80, 200, 80), (255, 150, 50), (210, 90, 220)]   # BGR：ボルト・ナット・ワッシャー・ばね
torch.set_num_threads(3)
MODEL = YOLO(ROOT / "models" / "counter.pt")
TRAYS = sorted((ROOT / "data" / "camera" / "station").glob("*.jpg"))      # カメラの代わりに、合成したトレイの画像を順に
app = FastAPI(title="検品ステーション")
app.mount("/static", StaticFiles(directory=ROOT / "app" / "static"), name="static")
tpl = Jinja2Templates(directory=ROOT / "app" / "templates")
RESULTS = {}


def inspect(i):
    """i 番目のトレイ：位置合わせ → 数える → セットと比べる（結果は覚えておく）"""
    if i not in RESULTS:
        cam = cv2.imread(str(TRAYS[i]))
        t0 = time.perf_counter()
        top, corners = align.align(cam)
        found, res = count(MODEL, [top])
        ms = (time.perf_counter() - t0) * 1000
        RESULTS[i] = {"no": i + 1, "name": TRAYS[i].stem, "found": found[0].tolist(), "ms": ms, **compare(found[0], SET_A),
                      "truth": json.loads(TRAYS[i].with_suffix(".json").read_text())["counts"],
                      "cam": cam, "top": top, "corners": corners, "boxes": res[0].boxes}
    return RESULTS[i]


def png(img):
    return Response(cv2.imencode(".png", img)[1].tobytes(), media_type="image/png")


@app.get("/", response_class=HTMLResponse)
def station(request: Request, i: int = 0):
    i = max(0, min(i, len(TRAYS) - 1))
    done = [inspect(k) for k in range(i + 1)]
    r = done[-1]
    rows = [{"name": NAMES_JA[k], "found": r["found"][k], "want": SET_A[c], "diff": r["diff"][c]} for k, c in enumerate(CLASSES)]
    return tpl.TemplateResponse(request, "station.html", {"r": r, "rows": rows, "i": i, "n": len(TRAYS), "page": "station",
                                                          "ok": sum(x["ok"] for x in done), "ng": sum(not x["ok"] for x in done)})


@app.get("/camera/{i}.png")
def camera_png(i: int):
    r = inspect(i)
    img = r["cam"].copy()
    cv2.polylines(img, [r["corners"].astype(np.int32)], True, (90, 220, 90), 3, cv2.LINE_AA)     # 見つけたトレイの四隅
    return png(img)


@app.get("/view/{i}.png")
def view_png(i: int):
    """真上から見たトレイ（2 倍）に、数えた枠を部品の色で"""
    r = inspect(i)
    img = cv2.resize(r["top"], None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    for (x0, y0, x1, y1), c in zip(r["boxes"].xyxy.numpy() * 2, r["boxes"].cls.int().tolist()):
        cv2.rectangle(img, (int(x0), int(y0)), (int(x1), int(y1)), COLORS[c], 2, cv2.LINE_AA)
    return png(img)


@app.get("/eval", response_class=HTMLResponse)
def evaluation(request: Request):
    rep = {s: json.load(open(ROOT / "reports" / f"count_{s}.json")) for s in ("val", "test_a", "test_b")}
    return tpl.TemplateResponse(request, "eval.html", {"rep": rep, "names": NAMES_JA, "page": "eval"})


@app.get("/api/tray/{i}")
def api_tray(i: int):
    r = inspect(i)
    return {k: r[k] for k in ("no", "name", "found", "diff", "ok", "ms", "truth")}
