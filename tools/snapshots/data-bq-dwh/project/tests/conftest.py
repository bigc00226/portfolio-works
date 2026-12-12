import pytest

from tools.bq_local import BQLocal


@pytest.fixture(scope="session")
def bq():
    """読み込み済みのローカルの検証環境（data/bq_local.duckdb）"""
    b = BQLocal()
    yield b
    b.close()
