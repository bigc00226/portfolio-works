# mihon-dwh

みほん生活館（架空の生活雑貨チェーン：店舗 12・オンラインストア）の業務データを BigQuery に集めるデータ基盤。自主開発・データはすべて架空。

- 基幹（MySQL `mihon_core`）の毎朝 3:10 のダンプ → CSV → BigQuery（`raw_mysql` → `stg` → `mart`）→ Looker Studio
- プロジェクト：`mihon-dwh-dev`（開発）・リージョン：`asia-northeast1`（東京）
- ローカルの検証：`tools/bq_local.py`（BigQuery の SQL を sqlglot で DuckDB に変換して実行・読み取り量は BigQuery の料金の数え方で見積もる）

```
python tools/bq_local.py apply sql/ddl/00_datasets.sql sql/ddl/10_raw_mysql.sql   # データセットと raw のテーブル
python -m loader.load_core dumps/mihon_core_20261101.sql --local                 # ダンプ → CSV → raw_mysql
python tools/bq_local.py apply sql/ddl/20_stg.sql sql/ddl/30_mart.sql            # stg・mart
pytest                                                                          # 基幹の締めとの突き合わせ
python tools/bq_local.py query sql/reports/monthly_store_sales.sql --param month_start:DATE:2026-10-01 --dry-run
```

本番では `out/*.csv` を `gs://mihon-dwh-dev-landing/core/<日付>/` に置き、`bq load` で `raw_mysql` に読み込む。
