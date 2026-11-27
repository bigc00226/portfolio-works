import json
from pathlib import Path

import cv2
import numpy as np

from counter import align

DATA = Path(__file__).resolve().parents[1] / "data"


def test_corners_in_order():
    """2 番ラインのカメラの画像で、トレイの四隅が左上・右上・右下・左下の順に見つかる"""
    for p in sorted((DATA / "camera" / "test_b").glob("*.jpg"))[:10]:
        want = np.float32(json.loads(p.with_suffix(".json").read_text())["corners"])
        assert np.abs(align.find_corners(cv2.imread(str(p))) - want).max() < 6, p.name


def test_aligned_view_matches_top_view():
    p = sorted((DATA / "camera" / "test_b").glob("*.jpg"))[0]
    top, _ = align.align(cv2.imread(str(p)))
    want = cv2.imread(str(DATA / "images" / "test_b" / p.name))
    assert np.abs(top.astype(int) - want.astype(int))[20:-20, 20:-20].mean() < 12
