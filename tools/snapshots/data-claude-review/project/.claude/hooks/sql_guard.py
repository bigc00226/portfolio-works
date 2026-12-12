"""Claude Code のフック（PreToolUse：MCP の run_query を実行する前）

標準入力の JSON（tool_input.sql）を確かめ、CLAUDE.md の決まりに合わないクエリは止める。
終了コード 2 で止めると、標準エラーに書いた理由が Claude に返る（Claude が書き直す）。
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from tools.sql_rules import scan  # noqa: E402


def check(sql: str) -> list[str]:
    """決まりに合わない点（なければ空）：tools/review_sql.py と同じく dry run で確かめる"""
    return scan(sql)[1]


def main():
    data = json.load(sys.stdin)
    problems = check(data["tool_input"]["sql"])
    if problems:
        print("sql_guard：実行しませんでした（CLAUDE.md「SQL の書き方」の 1）", file=sys.stderr)
        for p in problems:
            print(f"- {p}", file=sys.stderr)
        print("order_date そのものを日付の範囲で絞って、書き直してください", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
