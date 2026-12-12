# mihon-dq-watch

みほん生活館（架空の生活雑貨チェーン）の DWH の、データ品質の監視。自主開発・データはすべて架空。

- 毎朝 7:00（日本時間）に Cloud Scheduler が Cloud Run ジョブ `mihon-dq-watch` を起動（取り込み 5:30・Dataform 6:00 のあと）
- **チェック**（`checks.yaml`）：前日の分が届いているか（到着）・件数がふだんどおりか・キーの重複・必須の列の NULL
- **クエリの費用**：`INFORMATION_SCHEMA.JOBS`（ジョブの履歴）から、利用者（サービスアカウント）ごと・日ごとの課金バイト。
  ダッシュボードはデータソースごとにサービスアカウントを分けているので、ダッシュボードごとにわかる
- 結果は `ops.dq_results` に 1 チェック 1 行。失敗と、上限を超えた費用は Slack の `#data-alerts` へ

サービスアカウント `dq-watch`：BigQuery ジョブユーザー・見るデータセットの閲覧者・`ops` の編集者。
ジョブの履歴を読むので、プロジェクトの BigQuery リソース閲覧者も付ける。

```
python -m devtools.make_dwh                     # ローカルの検証環境（架空の DWH とジョブの履歴）
python tools/bq_local.py apply sql/ddl/ops.sql  # 結果のテーブル
python devtools/mock_webhook.py                 # Slack の Webhook の受け口（4795 番）
python -m dqwatch.main checks                   # チェック（.env の BQ_LOCAL=1 でローカルに）
python -m dqwatch.main cost                     # クエリの費用
python -m dqwatch.main backtest raw_ec.orders --to 2026-11-14 --days 28
```
