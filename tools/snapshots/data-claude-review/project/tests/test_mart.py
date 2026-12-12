"""sql/mart/ の SQL が、すべてレビュー（tools/review_sql.py）を通ること"""
from pathlib import Path

import pytest

import review_sql


@pytest.mark.parametrize("path", sorted(p.as_posix() for p in Path("sql/mart").glob("*.sql")))
def test_review(path):
    problems = [f"{title}：{'、'.join(d)}" for ok, title, d in review_sql.review(path) if not ok]
    assert problems == []
