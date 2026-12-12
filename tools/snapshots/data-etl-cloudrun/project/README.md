# mihon-etl

みほん生活館（架空の生活雑貨チェーン）の日次のデータ連携。自主開発・データはすべて架空。

- 毎朝 5:30（日本時間）に Cloud Scheduler が Cloud Run ジョブ `mihon-etl-daily` を起動
- 前日（日本時間）に更新された受注を EC 基盤の API から、配送状況を物流会社の S3（AWS）から取り込み、BigQuery へ
- 実行ごとに `ops.job_runs` に 1 行。失敗したら Slack の `#data-alerts` に通知し、終了コード 1（Cloud Run は失敗として記録・再試行）

```
python tools/bq_local.py apply sql/ddl/00_tables.sql      # ローカルの検証環境のテーブル
python devtools/mock_ec_api.py                            # EC 基盤の API のモック（4791 番）
moto_server -p 4792                                       # S3 のモック（moto）
python -m devtools.seed_s3 --put 2026-11-03               # 物流会社の CSV を置く
python devtools/mock_webhook.py                           # Slack の Webhook の受け口（4793 番）
python -m etl.main --date 2026-11-03                      # 取り込み（.env の BQ_LOCAL=1 でローカルに書く）
pytest
```

デプロイ：`deploy/deploy.ps1`（コンテナのビルド → Cloud Run ジョブ → Cloud Scheduler）。
