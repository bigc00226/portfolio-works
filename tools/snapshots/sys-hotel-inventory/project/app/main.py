"""旅館の客室在庫・料金の一元管理 API（予約サイトの Webhook・管理画面）"""
from fastapi import FastAPI
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from . import admin, webhooks

app = FastAPI(title="旅館みほん 在庫・料金 API")
app.mount("/static", StaticFiles(directory="app/static"), name="static")
app.include_router(webhooks.router)
app.include_router(admin.router)


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse("/admin")
