# 日次のデータ連携（mihon-etl）

## 流れ

1. **Cloud Scheduler** `mihon-etl-daily-0530`：毎日 5:30（`Asia/Tokyo`）に Cloud Run ジョブを実行
2. **Cloud Run ジョブ** `mihon-etl-daily`：タスク 1・タイムアウト 15 分・失敗したら 1 回だけ再試行（`maxRetries: 1`）
3. 抽出：前日（**日本時間**）に更新された受注（EC 基盤の API）、物流会社の配送状況（AWS の S3・`status/<日付>.csv`）
4. 読み込み：`raw_ec.orders`（受注 ID で MERGE）・`raw_carrier.shipments`（その日の分を入れ替え）
5. 記録：`ops.job_runs`（開始・終了・件数・状態・失敗の理由）

## 決まり

- **再実行しても同じ結果**（冪等）：Cloud Run の再試行・手での取り直しで二重にならない
- **失敗は失敗として終わる**：例外は記録して通知したうえで終了コード 1。成功のふりをしない
- API の件数（`total`）と取得した件数が合わなければ失敗にする
- コンテナの時刻は UTC。「前日」は日本時間で数える
- 秘密の値（API のトークン・Webhook の URL）は Secret Manager から環境変数に渡す

## 権限（サービスアカウント `etl-runner`）

BigQuery のジョブの実行（プロジェクト）・`raw_ec`・`raw_carrier`・`ops` のデータの編集（データセット）・シークレットの読み取り（2 つ）だけ。S3 は物流会社が発行した読み取り専用のアクセスキー（Secret Manager）。
