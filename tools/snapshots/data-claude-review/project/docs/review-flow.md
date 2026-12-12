# AI が書いた SQL のレビューの流れ

1. **依頼**：人が Claude Code に、作りたいテーブル（粒度・期間・列）を伝える
2. **調べて書く**：Claude は `CLAUDE.md` を読み、MCP の `bigquery` サーバーでテーブルを調べ、`run_query` で試しながら書く
   - MCP サーバーは読み取り専用（SELECT だけ。データベースも読み取り専用で開く）
   - `run_query` の前にフック（`.claude/hooks/sql_guard.py`）が dry run で確かめ、全期間を読むクエリ・1 GB を超えるクエリは止める
3. **機械のレビュー**：`python tools/review_sql.py`（Claude も実行してよい）がすべて OK になるまで直す
   - 書式（sqlfluff）・読み取り量（dry run）・粒度（`-- grain:`）・元のテーブルとの突き合わせ（`-- check:`）
4. **人のレビュー**：差分を読み、`pytest` を通してから人がコミットする（Claude にはコミット・プッシュを許可しない）
5. **ルールを育てる**：機械のレビューで見つかった誤りは、`CLAUDE.md` のルールとテストに足す
