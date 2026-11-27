from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_pages():
    assert "商品ごとの観点" in client.get("/").text
    r = client.get("/product/G", params={"aspect": "容器", "sign": "-"})
    assert r.status_code == 200 and "容器 の否定" in r.text


def test_analyze_a_new_review():
    r = client.post("/analyze", data={"text": "ポンプがすぐ壊れて、押しても出てこない。"})
    assert r.status_code == 200 and "観点ごとの確率" in r.text
