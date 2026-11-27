"""人員計画の画面（FastAPI ＋ Jinja2）：11 月の日ごとの予測と、選んだ日の 30 分ごとの入電・必要人数・シフト"""
import json
from datetime import date

from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from forecast import backtest, data, plan

from . import charts

app = FastAPI(title="人員計画")
app.mount("/static", StaticFiles(directory="app/static"), name="static")
templates = Jinja2Templates(directory="app/templates")
PLAN, REPORT = plan.OUT, backtest.OUT


@app.get("/")
def index(request: Request, day: str = "2026-11-02"):
    p = json.loads(PLAN.read_text(encoding="utf-8"))
    r = json.loads(REPORT.read_text(encoding="utf-8"))
    d = next((x for x in p["days"] if x["day"] == day), p["days"][0])
    return templates.TemplateResponse(request, "index.html", {
        "p": p, "r": r, "d": d, "dow": data.WEEK[date.fromisoformat(d["day"]).weekday()],
        "total": sum(x["calls"] for x in p["days"]),
        "month": charts.month(p["days"], d["day"]),
        "calls": charts.slots(d["slots"], "calls", "入電（件）", "#257de0"),
        "staff": charts.slots(d["slots"], "staff", "シフトの人数（人）", "#1b64be", inner="agents"),
        "bias": charts.bias(r["bias"]),
    })
