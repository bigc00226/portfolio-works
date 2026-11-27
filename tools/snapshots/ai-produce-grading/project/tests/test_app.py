import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

from app import main
from grading import data


def test_same_preprocessing_as_training():
    """選果場の PC の前処理（Pillow・NumPy）が、学習の EVAL_TF と同じ"""
    img = Image.open(data.DATA / "images" / main.LINE[0][1][0])
    np.testing.assert_allclose(main.preprocess(img), data.EVAL_TF(img.convert("RGB")).numpy(), atol=1e-5)
    assert main.GRADES == data.GRADES and main.IMG == data.IMG


def test_line_page_and_api():
    c = TestClient(main.app)
    assert "選果ライン" in c.get("/?i=0").text
    r = c.get("/api/fruit/0").json()
    assert r["grade"] in data.GRADES and abs(sum(r["prob"]) - 1) < 1e-4
