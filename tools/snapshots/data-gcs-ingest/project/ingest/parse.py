"""取引先のファイルを読む：文字コード → CSV → スキーマ（sources.yaml）と照らして、正しい行と不正な行に分ける"""
import csv
import datetime as dt
import io
import re

from .config import SCHEMAS


class FileError(Exception):
    """ファイル全体が読めない（文字コード・見出し）"""


def to_value(col: dict, text: str):
    """1 つの値を、列の型に（合わなければ ValueError）"""
    if col["type"] == "INT64":
        return int(text)
    if col["type"] == "DATE":
        return dt.date.fromisoformat(text.replace("/", "-"))  # Excel で保存すると 2026/11/18 になる
    if "pattern" in col and not re.fullmatch(col["pattern"], text):
        raise ValueError(text)
    return text


def check_row(schema: list[dict], row: dict) -> dict:
    """1 行をスキーマと照らす → 列名: 値（不正なら ValueError：どの列の、どの値か）"""
    out = {}
    for col in schema:
        text = (row.get(col["header"]) or "").strip()
        if not text:
            if col.get("required"):
                raise ValueError(f"{col['header']}：空")
            out[col["name"]] = None
            continue
        try:
            out[col["name"]] = to_value(col, text)
        except ValueError:
            raise ValueError(f"{col['header']}：{text!r} が {col.get('pattern') or col['type']} に合わない") from None
    return out


def parse(data: bytes, table: str, encoding: str = "utf-8-sig"):
    """→ (正しい行, 不正な行)。正しい行は 列名: 値 と _row（行番号）、不正な行は (行番号, 理由, 元の値)"""
    schema = SCHEMAS[table]
    try:
        text = data.decode(encoding)
    except UnicodeDecodeError as e:
        raise FileError(f"文字コード：{encoding} として読めない（{e.start + 1} バイト目が 0x{data[e.start]:02x}）") from None
    reader = csv.DictReader(io.StringIO(text, newline=""))
    missing = [c["header"] for c in schema if c["header"] not in (reader.fieldnames or [])]
    if missing:
        raise FileError(f"見出しがない：{'・'.join(missing)}")
    good, bad = [], []
    for n, row in enumerate(reader, start=2):  # 1 行目は見出し
        try:
            good.append({**check_row(schema, row), "_row": n})
        except ValueError as e:
            bad.append((n, str(e), row))
    return good, bad
