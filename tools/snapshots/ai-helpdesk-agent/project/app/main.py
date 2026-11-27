"""社内ヘルプデスクのチャット画面（FastAPI ＋ Jinja2）

    uvicorn app.main:app --port 4831
"""
import time

from fastapi import FastAPI, Form, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from helpdesk import graph, users
from helpdesk.config import TODAY, USER_ID

app = FastAPI(title="社内ヘルプデスク")
app.mount("/static", StaticFiles(directory="app/static"), name="static")
pages = Jinja2Templates(directory="app/templates")
pages.env.policies["json.dumps_kwargs"] = {"ensure_ascii": False}  # 引数の日本語をそのまま表示
agent = graph.build()
talk = []  # 画面の会話（このデモは 1 人分）


@app.get("/", response_class=HTMLResponse)
def home(request: Request):
    return pages.TemplateResponse(request, "chat.html", {"user": users.get(USER_ID), "today": TODAY, "talk": talk})


@app.post("/ask")
def ask(q: str = Form(...)):
    t0 = time.perf_counter()
    s = agent.invoke({"question": q, "user": users.get(USER_ID), "today": TODAY, "steps": []})
    talk.append({"q": q, "steps": s["steps"], "answer": s["answer"], "answer_sec": s["answer_sec"],
                 "sec": round(time.perf_counter() - t0, 1)})
    return RedirectResponse("/", status_code=303)
