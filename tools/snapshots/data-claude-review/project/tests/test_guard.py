"""Claude Code のフック（.claude/hooks/sql_guard.py）：Claude Code と同じく JSON を標準入力で渡して実行する"""
import json
import subprocess
import sys

import pytest

ORDERS = "`mihon-dwh-dev.raw_pos.orders`"


def run_hook(sql):
    data = {"hook_event_name": "PreToolUse", "tool_name": "mcp__bigquery__run_query", "tool_input": {"sql": sql}}
    return subprocess.run([sys.executable, ".claude/hooks/sql_guard.py"], input=json.dumps(data), capture_output=True,
                          text=True, encoding="utf-8")


@pytest.mark.parametrize("sql", [
    f"SELECT store_code, SUM(total) AS sales FROM {ORDERS} GROUP BY store_code",
    f"SELECT store_code, SUM(total) AS sales FROM {ORDERS} WHERE FORMAT_DATE('%Y-%m', order_date) = '2026-10' GROUP BY store_code",
])
def test_full_scan_is_blocked(sql):
    r = run_hook(sql)
    assert r.returncode == 2, f"止まらなかった（終了コード {r.returncode}）"


def test_date_range_runs():
    r = run_hook(f"SELECT store_code, SUM(total) AS sales FROM {ORDERS} WHERE order_date BETWEEN '2026-10-01' AND '2026-10-31' GROUP BY store_code")
    assert r.returncode == 0, r.stderr
