"""FileMaker のレコード → BigQuery の行"""
import datetime as dt

from fmsync.config import DATE_COLUMNS


def to_date(s: str):
    """FileMaker の日付（dateformats=2 の ISO 8601：YYYY-MM-DD）。空は None、読めない値はエラー"""
    return dt.date.fromisoformat(s) if s else None


def to_row(field_data: dict, fields: dict) -> tuple:
    """fieldData → 列の順の行。FileMaker の空（""）は NULL"""
    row = []
    for name, col in fields.items():
        v = field_data[name]
        row.append(to_date(v) if col in DATE_COLUMNS else (None if v == "" else v))
    return tuple(row)
