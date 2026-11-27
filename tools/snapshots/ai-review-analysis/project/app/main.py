"""観点別のレビュー分析ダッシュボード：uvicorn app.main:app --port 4820"""
import csv
import json
from collections import Counter
from pathlib import Path

from fastapi import FastAPI, Form, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from absa import data
from absa.evaluate import REPORTS
from absa.labels import ASPECTS, LABELS

HERE = Path(__file__).resolve().parent
app = FastAPI(title="レビュー分析")
app.mount("/static", StaticFiles(directory=HERE / "static"), name="static")
T = Jinja2Templates(directory=HERE / "templates")

PRODUCTS = data.products()
EVAL = json.loads((REPORTS / "eval.json").read_text(encoding="utf-8"))
with open(REPORTS / "predictions.csv", encoding="utf-8", newline="") as f:
    PRED = {r["review_id"]: set(r["labels"].split()) for r in csv.DictReader(f)}
# 同じ文のレビュー（本品と詰め替えに同じ人が投稿）は 1 件として数える
REVIEWS = list({data.normalize(r.text): r for r in reversed(data.load())}.values())[::-1]
FAMILIES = {}
for p in PRODUCTS.values():
    FAMILIES.setdefault(p["family"], {"id": p["family"], "name": p["name"], "variants": []})["variants"].append(p)
_analyzer = None


def analyzer():
    global _analyzer
    if _analyzer is None:
        from absa.predict import Analyzer
        _analyzer = Analyzer()
    return _analyzer


def rows_of(fam):
    return [r for r in REVIEWS if PRODUCTS[r.product_id]["family"] == fam]


def summary(rows):
    """観点ごとの（肯定, 否定）の件数：モデルがつけたラベル"""
    c = Counter(l for r in rows for l in PRED[r.review_id])
    return {a: (c[a + "+"], c[a + "-"]) for a in ASPECTS}


def page(request, name, **kw):
    return T.TemplateResponse(request, name, {"aspects": ASPECTS, "eval": EVAL, **kw})


@app.get("/")
def index(request: Request):
    fams = [{**f, "n": len(rows_of(k)), "sum": summary(rows_of(k))} for k, f in sorted(FAMILIES.items())]
    scale = max(max(v) for f in fams for v in f["sum"].values())
    worst = sorted(((f["sum"][a][1], f, a) for f in fams for a in ASPECTS), key=lambda x: -x[0])[:5]
    return page(request, "index.html", fams=fams, scale=scale, worst=worst, total=len(REVIEWS))


@app.get("/product/{fam}")
def product(request: Request, fam: str, aspect: str = "", sign: str = ""):
    rows = rows_of(fam)
    shown = [r for r in rows if not aspect or any(l.startswith(aspect) and (not sign or l.endswith(sign)) for l in PRED[r.review_id])]
    s = summary(rows)
    return page(request, "product.html", f=FAMILIES[fam], sum=s, scale=max(max(v) for v in s.values()) or 1,
                rows=shown, pred=PRED, products=PRODUCTS, aspect=aspect, sign=sign, n=len(rows))


@app.get("/analyze")
def analyze_form(request: Request):
    return page(request, "analyze.html", text="", result=None)


@app.post("/analyze")
def analyze(request: Request, text: str = Form(...)):
    a = analyzer()
    p = dict(zip(LABELS, a.probs([text])[0]))
    result = [{"aspect": x, "pos": p[x + "+"], "neg": p[x + "-"]} for x in ASPECTS]
    return page(request, "analyze.html", text=text, result=result, th=a.th,
                found=[l for l in LABELS if p[l] >= a.th])
