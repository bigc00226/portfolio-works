# このリポジトリで SQL を書くときのルール（Claude Code が読む）

## データ
- BigQuery のプロジェクト `mihon-dwh-dev`。ローカルでは `tools/bq_local.py` の検証環境（`python build.py` で作る）
- テーブルを調べるときは MCP の `bigquery` サーバー（list_tables・describe_table・dry_run・run_query）を使う。`bq` コマンドは使わない
- `raw_pos.orders`：注文（1 行 1 注文。`total` は注文の合計金額）
- `raw_pos.order_items`：注文の明細（1 行 1 商品。`amount` はその行の金額）
- `raw_pos.stores`：店舗
- `orders` と `order_items` は `order_date` で日ごとにパーティション分割している

## SQL の書き方
1. パーティション分割したテーブルは、必ず `order_date` そのものを日付の範囲で絞る（`FORMAT_DATE` などで包まない）
2. `SELECT *` は使わない。要る列だけを書く
3. `sql/mart/` のファイルの先頭に `-- grain:`（1 行が何か）と `-- check:`（元のテーブルと突き合わせる合計）を書く
4. 金額は、その金額を持つテーブルの粒度で合計する。粒度の違うテーブルと結合するときは、先に集計してから結合する

## 書いたあと
- `python tools/review_sql.py <ファイル>` がすべて OK になるまで直す
- コミットはしない（人が差分を読んでからコミットする）
