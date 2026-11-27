"""社員（架空）"""
import json
from pathlib import Path

DATA = Path("data")


def get(employee_id):
    return next(e for e in json.loads((DATA / "employees.json").read_text(encoding="utf-8")) if e["id"] == employee_id)
