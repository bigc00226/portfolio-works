import pytest

from tools.bq_local import BQLocal


@pytest.fixture(scope="session")
def bq():
    """build.py で作ったローカルの検証環境（data/bq_local.duckdb）"""
    b = BQLocal()
    yield b
    b.close()


def one(bq, sql):
    return bq.execute(sql)[1][0]
