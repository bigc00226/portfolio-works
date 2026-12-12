# mihon-analytics

みほん生活館（架空の生活雑貨チェーン）の分析用の SQL を、Claude Code と一緒に書くためのリポジトリ。自主開発・データはすべて架空。

- `CLAUDE.md`：Claude Code が守るルール（データ・SQL の書き方・書いたあと）
- `.mcp.json`：BigQuery を調べる MCP サーバー（`mcp_server/bq_server.py`）。**読み取り専用**
- `.claude/settings.json`：許可するツールと、実行する前のフック（`.claude/hooks/sql_guard.py`：dry run で確かめて止める）
- `tools/review_sql.py`：AI が書いた SQL のレビュー（書式・読み取り量・粒度・元のテーブルとの突き合わせ）
- ローカルの検証環境：`tools/bq_local.py`（BigQuery の SQL を DuckDB で実行・dry run で読み取り量を見積もる）

```
python devtools/make_seed.py; python build.py
python devtools/mcp_call.py list_tables          # MCP サーバーを Claude Code と同じく stdio で呼ぶ
python tools/review_sql.py sql/mart/*.sql
pytest
```
