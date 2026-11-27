"""後払い審査 API と運用の画面

    uvicorn app.main:app --port 4831

モデルは MLflow のモデルレジストリから別名（champion / challenger）で読み込む。config/serving.json の mode：
  champion  champion だけで判定
  shadow    判定は champion。challenger は同じ申込を採点して記録するだけ
  canary    申込者の canary_share（0.1 なら 10%）を challenger で判定。もう一方は記録だけ
"""
import json
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field

from credit import features, metrics, registry, routing

from . import charts

CONFIG = Path("config/serving.json")
LOG = Path("logs/requests.jsonl")
DRIFT = Path("reports/drift.json")
cfg, models = {}, {}


class Application(BaseModel):
    """チェックアウトから届く申込（金額はすべて円）"""
    application_id: str
    customer_id: str
    applied_at: datetime
    age: int = Field(ge=18, le=100)
    annual_income: int = Field(ge=0, description="年収（円）")
    employment: str
    category: str
    amount: int = Field(gt=0, description="注文金額（円）")
    prior_orders: int = Field(ge=0)
    prior_late: int = Field(ge=0)
    night_order: int = Field(ge=0, le=1)
    same_address: int = Field(ge=0, le=1)


@asynccontextmanager
async def lifespan(app):
    cfg.clear()
    cfg.update(json.loads(CONFIG.read_text(encoding="utf-8")))
    models.clear()
    for alias in ["champion"] + (["challenger"] if cfg["mode"] != "champion" else []):
        models[alias] = registry.load(alias)
        print(f"{alias}: {registry.NAME} version {models[alias][0]}（mode {cfg['mode']}）", flush=True)
    LOG.parent.mkdir(exist_ok=True)
    yield


app = FastAPI(title="後払い審査 API", lifespan=lifespan)
app.mount("/static", StaticFiles(directory="app/static"), name="static")
pages = Jinja2Templates(directory="app/templates")


def to_frame(a: Application) -> pd.DataFrame:
    row = a.model_dump(exclude={"application_id", "customer_id", "applied_at"})
    row["income_man"] = row.pop("annual_income") / 10_000  # 学習データの年収は万円、チェックアウトは円
    return features.frame(pd.DataFrame([row]))


@app.post("/score")
def score(a: Application):
    X = to_frame(a)
    scores = {alias: float(m.predict_proba(X)[0, 1]) for alias, (_, m) in models.items()}
    use = "champion"
    if cfg["mode"] == "canary" and routing.use_challenger(a.customer_id, cfg["canary_share"]):
        use = "challenger"
    p = scores[use]
    out = {"application_id": a.application_id, "model": f"{use} v{models[use][0]}", "pd": round(p, 6),
           "decision": "承認" if p < metrics.THRESHOLD else "保留"}
    rec = {"applied_at": a.applied_at.isoformat(), "customer_id": a.customer_id, "mode": cfg["mode"],
           **X.iloc[0].to_dict(), **out, "scores": {k: round(v, 6) for k, v in scores.items()}}
    with LOG.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return out


@app.get("/", response_class=HTMLResponse)
def dashboard(request: Request):
    """運用の画面：モデルと別名・日ごとの申込と判定したモデル・シャドーの一致率・ドリフト（PSI）と再学習"""
    df = pd.DataFrame([json.loads(s) for s in LOG.read_text(encoding="utf-8").splitlines()] if LOG.exists() else [])
    drift = json.loads(DRIFT.read_text(encoding="utf-8")) if DRIFT.exists() else None
    ctx = {"cfg": cfg, "versions": registry.versions(), "n": len(df), "drift": drift, "labels": features.LABELS}
    if len(df):
        df["day"] = pd.to_datetime(df.applied_at).dt.strftime("%m/%d")
        df["who"] = df.model.str.split().str[0]
        days = [(d, int((g.who == "champion").sum()), int((g.who == "challenger").sum())) for d, g in df.groupby("day")]
        both = [s for s in df.scores if len(s) == 2]
        canary = df[df["mode"] == "canary"].groupby("customer_id").who.agg(["size", "nunique"])
        canary = canary[canary["size"] > 1]
        ctx |= {"period": f"{df.day.min()}〜{df.day.max()}", "daily": charts.daily(days),
                "by_model": [(m, len(g), (g.decision == "承認").mean(), g.pd.mean()) for m, g in df.groupby("model")],
                "agree": (sum((s["champion"] < metrics.THRESHOLD) == (s["challenger"] < metrics.THRESHOLD) for s in both)
                          / len(both)) if both else None,
                "n_both": len(both), "repeat": len(canary), "mixed": int((canary["nunique"] > 1).sum())}
    if drift:
        ctx["bins"] = {c: charts.bins(f["ref"], f["cur"]) for c, f in drift["features"].items()}
    return pages.TemplateResponse(request, "dashboard.html", ctx)
