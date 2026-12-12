"""EC 基盤の受注 API：その日に更新された受注（1 ページ 100 件・カーソルで次のページ）"""
import datetime as dt

import requests

from .config import EC_API_TOKEN, EC_API_URL, JST


def fetch_orders(day: dt.date) -> list[dict]:
    start = dt.datetime.combine(day, dt.time(), JST)
    params = {
        "updated_from": start.isoformat(),
        "updated_to": (start + dt.timedelta(days=1)).isoformat(),
        "limit": 100,
    }
    orders = []
    while True:
        page = _get("/v1/orders", params)
        orders += page["orders"]
        if not page["next_cursor"]:  # 最後のページ
            break
        params["cursor"] = page["next_cursor"]
    if len(orders) != page["total"]:
        raise RuntimeError(f"受注の件数が合わない：取得 {len(orders)} 件・API の件数 {page['total']} 件")
    return orders


def _get(path: str, params: dict) -> dict:
    r = requests.get(EC_API_URL + path, params=params, headers={"Authorization": f"Bearer {EC_API_TOKEN}"}, timeout=30)
    r.raise_for_status()
    return r.json()
