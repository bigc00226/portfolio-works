import shutil
from datetime import date

import pytest

from helpdesk import tools, users


@pytest.fixture
def data(tmp_path, monkeypatch):
    """data/ の写しを使う（予約やチケットを書き込んでも元のデータは変わらない）"""
    shutil.copytree("data", tmp_path / "data")
    monkeypatch.setattr(tools, "DATA", tmp_path / "data")
    return tmp_path / "data"


@pytest.fixture
def me():
    return users.get("E1001")


TODAY = date(2026, 11, 8)
