# mihon-supplier-ingest

みほん生活館（架空の生活雑貨チェーン）の、取引先から届く納品予定（ASN）のファイルの取り込み。自主開発・データはすべて架空。

- 取引先は `gs://mihon-supplier-inbox/<取引先>/` に CSV を置く
- 置かれると Eventarc（`google.cloud.storage.object.v1.finalized`）が Cloud Run 関数 `ingest-asn`（`main.py` の `on_finalize`）を呼ぶ
- 列や型を `sources.yaml` のスキーマと照らし、正しい行は `raw_supplier.asn`、不正な行は `raw_supplier.quarantine`（理由と元の値）へ
- 1 回の処理ごとに `ops.ingest_log` に 1 行
- 原因を直したら `python -m ingest.reprocess <ファイル>` で、隔離した行を取り込み直す
- 関数が 2xx を返さないと、Eventarc は時間をおいて同じイベントを送り直す（最大 24 時間）。届け方は「少なくとも 1 回」

サービスアカウント `ingest-asn`：バケットの閲覧者・BigQuery ジョブユーザー・`raw_supplier` と `ops` の編集者。

## ローカルで動かす

```
python tools/bq_local.py apply sql/ddl/*.sql                                           # 取り込み先・隔離・記録のテーブル
functions-framework --target on_finalize --signature-type cloudevent --host 127.0.0.1  # 関数（:8080）
python -m devtools.gcs_local upload samples/sup-a/asn_20261114.csv                     # アップロード → イベント
python tools/bq_local.py query sql/check/by_file.sql                                   # ファイルごとの行数
```

`.env`（`.env.example` から）の `BQ_LOCAL=1`・`GCS_LOCAL=1` で、BigQuery と Cloud Storage の代わりにローカルを使う。

## デプロイ

```
gcloud run deploy ingest-asn --source . --function on_finalize --base-image python312 \
  --region asia-northeast1 --no-allow-unauthenticated \
  --service-account ingest-asn@mihon-dwh-dev.iam.gserviceaccount.com

gcloud eventarc triggers create ingest-asn-finalized --location asia-northeast1 \
  --destination-run-service ingest-asn --destination-run-region asia-northeast1 \
  --event-filters type=google.cloud.storage.object.v1.finalized \
  --event-filters bucket=mihon-supplier-inbox \
  --service-account eventarc-trigger@mihon-dwh-dev.iam.gserviceaccount.com
```

トリガーのサービスアカウントには Eventarc イベント受信者と、関数の起動元（Cloud Run 起動元）。
Cloud Storage のサービス エージェントには Pub/Sub パブリッシャー。
