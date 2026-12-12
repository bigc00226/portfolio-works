# mihon-dataform

みほん生活館（架空）の EC の注文から、日別の売上の KPI を作る Dataform のワークフロー。

## 流れ

    raw.ec_orders            ETL が毎晩 2 時に、前日に作成・更新された注文を追記する（declaration）
      → staging.stg_orders   ビュー：1 注文 1 行に
      → marts.fct_orders     増分：前回より後に更新された注文だけを取り込む
      → marts.kpi_daily_sales  テーブル：日別の売上。ダッシュボードが読む

- 本番：Dataform のワークフロー構成で、毎晩 3 時に実行する（ETL のあと）
- アサーション：主キーの重複・必須の列・値の範囲。失敗したら Slack に通知
- CI：PR ごとに GitHub Actions で確かめる（.github/workflows/dataform.yml）

## 開発（ローカル）

BigQuery の代わりに、自作の bq_local（DuckDB）で動かす。

    npm install -g @dataform/cli@3.2.1
    uv venv && uv pip install -r requirements.txt
    python devtools/make_raw.py        # 開発用の raw（架空のデータ）
    dataform compile
    python tools/df_local.py run       # コンパイルして、依存関係の順に実行
