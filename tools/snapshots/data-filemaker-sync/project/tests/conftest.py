import datetime as dt

import pytest

from devtools import make_fm_data
from tools.fms_local import FileMakerStandIn, serve


class Clock:
    """テスト用の時計（進められる）"""

    def __init__(self):
        self.now = dt.datetime(2026, 11, 12, 7, 0)

    def __call__(self):
        return self.now

    def advance(self, **kw):
        self.now += dt.timedelta(**kw)


@pytest.fixture(scope="session")
def fm_data(tmp_path_factory):
    path = tmp_path_factory.mktemp("fms") / "mihon_houjin.json"
    make_fm_data.build(path, quotes=240)
    return path


@pytest.fixture
def fms(fm_data, tmp_path, monkeypatch):
    """開発用の FileMaker Data API（tools/fms_local.py）を、テストの中で起動する"""
    monkeypatch.chdir(tmp_path)  # data/ はテストごとの一時フォルダー
    app = FileMakerStandIn(fm_data, clock=Clock(), log=lambda s: None)
    srv = serve(app, port=0)
    app.url = f"http://127.0.0.1:{srv.server_address[1]}"
    yield app
    srv.shutdown()
