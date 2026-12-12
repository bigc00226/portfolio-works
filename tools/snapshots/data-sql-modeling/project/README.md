# mihon-customer

みほん生活館（架空の生活雑貨チェーン：店舗 12・オンラインストア）の顧客データの整備。自主開発・データはすべて架空。

- EC の会員と店舗の会員カードを **名寄せ** して共通の顧客 ID を作り、月次の顧客の KPI を BigQuery に置く（Looker Studio が読む）
- 層：`raw_ec`・`raw_pos`（元のシステムのまま）→ `stg`（型と表記ゆれを整える）→ `int`（名寄せ）→ `mart`（KPI）
- プロジェクト：`mihon-dwh-dev`（開発）・リージョン：`asia-northeast1`（東京）
- ローカルの検証：`tools/bq_local.py`（BigQuery の SQL を sqlglot で DuckDB に変換して実行）

```
python devtools/make_seed.py     # 架空のデータ（seed/*.csv）
python build.py                  # seed → raw → stg → int → mart（python build.py stg int で層だけ）
pytest                           # stg・名寄せ・KPI のテスト
python tools/bq_local.py query sql/checks/link_mismatch.sql
```

設計は `docs/design.md`、KPI の定義は `docs/kpi.md`。
