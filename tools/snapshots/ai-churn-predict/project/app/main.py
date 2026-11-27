"""ダッシュボード：uvicorn app.main:app --port 4800（python -m churn.train / churn.target の結果を見る）"""
import json
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from churn import explain, features, targeting

from . import charts

ROOT = Path(__file__).resolve().parents[1]
REPORTS = ROOT / "reports"
DAY = "2026-11-01"
PLAN = {"basic": "ベーシック", "premium": "プレミアム", "annual": "年額"}

app = FastAPI(title="解約予測ダッシュボード")
app.mount("/static", StaticFiles(directory=ROOT / "app" / "static"), name="static")
pages = Jinja2Templates(directory=ROOT / "app" / "templates")
pages.env.globals["PLAN"] = PLAN


def reports():
    ev = {m: json.loads((REPORTS / f"eval_{m}.json").read_text("utf-8")) for m in ("logreg", "hgb")}
    return ev, pd.read_csv(REPORTS / f"scored_{DAY}.csv")


def shown(name, v):
    return explain.describe(name, v) if name in explain.FORMAT else f"{explain.LABELS[name]}：{'はい' if v else 'いいえ'}"


@app.get("/", response_class=HTMLResponse)
def index(request: Request, cost: int = targeting.OFFER_COST, save: float = targeting.SAVE_RATE):
    ev, scored = reports()
    hgb, lr = ev["hgb"], ev["logreg"]
    t = targeting.choose(scored, scored.p, hgb["months"], save, cost)
    return pages.TemplateResponse(request, "index.html", {
        "day": DAY, "hgb": hgb, "lr": lr, "n": len(scored), "pred": scored.p.sum(), "cost": cost, "save": save,
        "count": len(t), "value": t.value.sum(), "loss": t.loss.sum(), "top": t.head(12).to_dict("records"),
        "gains": charts.gains_chart([
            ("hgb（勾配ブースティング）", charts.BLUE, charts.gains(hgb["y"], hgb["p"])),
            ("logreg（ロジスティック回帰）", charts.ORANGE, charts.gains(lr["y"], lr["p"])),
        ]),
        "calib": charts.calibration_chart([
            ("校正の前", charts.ORANGE, charts.calibration(hgb["y"], hgb["p_raw"])),
            ("校正の後", charts.BLUE, charts.calibration(hgb["y"], hgb["p"])),
        ]),
        "shap": charts.bars(hgb["shap"][:10], explain.LABELS),
    })


@app.get("/members/{member_id}", response_class=HTMLResponse)
def member(request: Request, member_id: str):
    ev, scored = reports()
    rows = scored[scored.member_id == member_id]
    if rows.empty:
        raise HTTPException(404, "会員が見つかりません")
    r = rows.iloc[0]
    items = sorted(((f, r[f"shap_{f}"]) for f in features.FEATURES), key=lambda q: -abs(q[1]))[:10]
    t = targeting.choose(rows, rows.p, ev["hgb"]["months"])
    return pages.TemplateResponse(request, "member.html", {
        "day": DAY, "m": r, "value": t.value.iloc[0] if len(t) else None,
        "ltv": targeting.ltv(rows.plan, ev["hgb"]["months"]).iloc[0],
        "chart": charts.contributions(items, {f: shown(f, r[f]) for f, _ in items}),
    })
