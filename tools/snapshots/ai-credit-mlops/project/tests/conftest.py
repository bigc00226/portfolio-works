import json

import pytest
from fastapi.testclient import TestClient

from app import main
from credit import data


@pytest.fixture(scope="session")
def test_rows():
    """テストの期間の申込から 200 件"""
    _, test = data.split(data.load())
    return test.sample(200, random_state=0)


@pytest.fixture(scope="session")
def checkout():
    """データの行 → チェックアウトが送る JSON（年収・金額は円）"""
    def to_json(r):
        return {"application_id": r["application_id"], "customer_id": r["customer_id"],
                "applied_at": r["applied_at"].isoformat(), "age": int(r["age"]),
                "annual_income": int(r["income_man"]) * 10_000, "employment": r["employment"],
                "category": r["category"], "amount": int(r["amount"]), "prior_orders": int(r["prior_orders"]),
                "prior_late": int(r["prior_late"]), "night_order": int(r["night_order"]),
                "same_address": int(r["same_address"])}
    return to_json


@pytest.fixture
def api(tmp_path, monkeypatch):
    """設定（mode・カナリアの割合）を決めて API を起動する。ログは一時フォルダーに"""
    clients = []

    def start(mode="champion", share=0.0):
        cfg = tmp_path / "serving.json"
        cfg.write_text(json.dumps({"mode": mode, "canary_share": share}), encoding="utf-8")
        monkeypatch.setattr(main, "CONFIG", cfg)
        monkeypatch.setattr(main, "LOG", tmp_path / "requests.jsonl")
        clients.append(TestClient(main.app).__enter__())
        return clients[-1]

    yield start
    for c in clients:
        c.__exit__(None, None, None)
