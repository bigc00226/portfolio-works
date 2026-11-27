"""勤務表の画面（FastAPI ＋ Jinja2）：できた勤務表をカレンダーの表で見る・条件のファイルを選んで作り直す"""
import json

from fastapi import FastAPI, Form, Request
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from roster import data, report, solve
from roster import rules as R

app = FastAPI(title="勤務表")
app.mount("/static", StaticFiles(directory="app/static"), name="static")
templates = Jinja2Templates(directory="app/templates")
RESULT = solve.OUT
SOURCES = {"data/requests.csv": "11/5 締め切りの希望", "data/requests_1108.csv": "11/8 に指定休を追加"}
CLS = {"日": "d", "夜": "n", "明": "a", "休": "o"}


@app.get("/")
def index(request: Request):
    res = json.loads(RESULT.read_text(encoding="utf-8"))
    p = data.load(res["source"])
    ctx = {"res": res, "p": p, "R": R, "sources": SOURCES, "cls": CLS, "week": [p.label(t)[-2] for t in range(len(p.days))]}
    if "roster" in res:
        ctx["s"] = report.stats(p, res["roster"])
        ctx["missed"] = set(ctx["s"]["missed"])
    return templates.TemplateResponse(request, "index.html", ctx)


@app.post("/solve")
def run(requests: str = Form(...), seconds: float = Form(R.TIME_LIMIT)):
    res = solve.solve(data.load(requests), seconds)
    RESULT.parent.mkdir(exist_ok=True)
    RESULT.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    return RedirectResponse("/", status_code=303)
