"""査定画面：uvicorn app.main:app --port 4801（python -m satei.train で作ったモデルを使う）"""
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, Query, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from satei import explain, features

from . import charts

ROOT = Path(__file__).resolve().parents[1]
DAY = pd.Timestamp("2026-11-10")  # 査定日

app = FastAPI(title="買取査定")
app.mount("/static", StaticFiles(directory=ROOT / "app" / "static"), name="static")
pages = Jinja2Templates(directory=ROOT / "app" / "templates")
model = joblib.load(ROOT / "models" / "model.joblib")


@app.get("/", response_class=HTMLResponse)
def index(request: Request, car_model: str = Query("ミニバン D", alias="model"), grade: str = "上級", color: str = "白パール",
          drive: str = "2WD", year: int = 2019, mileage_km: int = 62000, repaired: int = 0, inspection_months: int = 14):
    car = {"model": car_model, "grade": grade, "color": color, "drive": drive, "year": year, "mileage_km": mileage_km,
           "repaired": repaired, "inspection_months": inspection_months, "date": DAY}
    X = features.frame(pd.DataFrame([car]))
    price, lo, hi = (v[0] / 10000 for v in model.predict(X))
    contrib = model.contributions(X)[0]
    # 同じ車で走行距離だけを変えたとき（0〜15 万 km）
    km = np.arange(0, 155000, 5000)
    m, l, h = (v / 10000 for v in model.predict(features.frame(pd.DataFrame([car] * len(km)).assign(mileage_km=km))))
    return pages.TemplateResponse(request, "index.html", {
        "car": car, "levels": features.LEVELS, "day": DAY, "price": price, "lo": lo, "hi": hi,
        "base": float(np.exp(contrib[-1]) / 10000),
        "reasons": charts.reasons(explain.reasons(contrib, X.iloc[0])[:7]),
        "curve": charts.curve(km, m, l, h, mileage_km),
    })
