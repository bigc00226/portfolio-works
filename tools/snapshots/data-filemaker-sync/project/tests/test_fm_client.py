import re

import pytest

from fmsync.fm_client import FileMakerClient, FileMakerError


def client(fms, password="dev-only-password"):
    return FileMakerClient(host=fms.url, database="mihon_houjin", user="api_sync", password=password)


def test_all_pages(fms):
    """ページ送りで、レイアウトのレコードをすべて取る"""
    with client(fms) as fm:
        got = list(fm.iter_records("見積_API", page_size=100))
    assert len(got) == len(fms.data["tables"]["見積"])
    assert len({r["recordId"] for r in got}) == len(got)


def test_wrong_password(fms):
    """パスワードが違えばエラー 212"""
    with pytest.raises(FileMakerError) as e:
        client(fms, password="x").login()
    assert e.value.code == "212"


def test_dates_iso(fms):
    """日付は ISO 8601 で受け取る（dateformats=2）"""
    with client(fms) as fm:
        r = next(fm.iter_records("見積_API"))
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", r["fieldData"]["見積日"])


def test_token_expired(fms):
    """トークンは最後に使ってから 15 分で切れる（952）。ログインし直して続け、最後はログアウトする"""
    with client(fms) as fm:
        pages = fm.iter_records("見積_API", page_size=100)
        first = next(pages)
        fms.clock.advance(minutes=16)
        rest = list(pages)
    assert [first, *rest][-1]["recordId"] == str(len(fms.data["tables"]["見積"]))
    assert fms.open_sessions() == 0
