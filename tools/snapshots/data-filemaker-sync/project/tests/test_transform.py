import datetime as dt

import pytest

from fmsync.config import LINES, QUOTES
from fmsync.transform import to_date, to_row


def test_quote_row():
    """見積のレコード → quotes の行（FileMaker の空は NULL）"""
    fd = {"見積番号": "Q2611-001", "取引先ID": "C-0003", "見積日": "2026-11-02", "有効期限": "", "担当者": "佐藤", "状態": "作成中", "合計金額": 12000}
    assert to_row(fd, QUOTES[2]) == ("Q2611-001", "C-0003", dt.date(2026, 11, 2), None, "佐藤", "作成中", 12000)


def test_line_row():
    """明細のレコード → quote_lines の行（見積番号が外部キー）"""
    fd = {"明細ID": "L-000001", "見積番号": "Q2611-001", "行番号": 1, "商品コード": "KT-1000", "商品名": "フェイスタオル 白", "数量": 10, "単価": 280, "金額": 2800}
    assert to_row(fd, LINES[2]) == ("L-000001", "Q2611-001", 1, "KT-1000", "フェイスタオル 白", 10, 280, 2800)


def test_date_iso():
    """Data API の日付（dateformats=2：ISO 8601）"""
    assert to_date("2026-11-12") == dt.date(2026, 11, 12)


def test_date_unreadable_is_error():
    """読めない日付は NULL にせず、エラーにする"""
    with pytest.raises(ValueError):
        to_date("11/12/2026")
