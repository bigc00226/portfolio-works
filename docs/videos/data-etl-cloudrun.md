# 制作プロセス デモ — 自主開発（小売・EC の会社の業務データ基盤向け）Cloud Run ジョブと Cloud Scheduler で毎朝動く Python のデータ連携（再実行しても二重にならない・失敗の記録と通知）

> 一覧ページ（`/`）と再生ページ（`/watch/data-etl-cloudrun`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/data-etl-cloudrun/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 16 秒です。画面の時刻は 2026/11/04 07:00 から 08:20 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、架空の生活雑貨チェーン「みほん生活館」の **日次のデータ連携** の核心部分を再生します。毎朝 5:30（日本時間）に Cloud Scheduler が Cloud Run ジョブを起動し、前日に更新された受注を EC 基盤の API から、配送状況を物流会社が置く AWS の S3 から取り込んで BigQuery に入れます。
会社・受注・配送は **すべて架空** です（「みほん生活館」という名前は Web で検索して、同じ名前の実在の会社・店がないことを確かめました）。

**要件と構成 → 抽出と読み込み → 再実行しても二重にしない → 失敗を記録して通知する → Cloud Run ジョブと Scheduler**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/data-etl-cloudrun/project/`（完成形）と、動画の途中の状態（3 つのミスが残っている最初の版から順に直す）を作る `stages.js`。VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です（入力し終えると、実際に動かしたその段階のコードと同じになります。再生中に照合しています）。
  - **ターミナルの出力**：`python -m etl.main …`・`python -m devtools.seed_s3 …`・`bq_local.py apply / query / tables`・`pytest`・`$LASTEXITCODE`、それに 3 つの開発用のサーバー（EC 基盤の API のモック・S3 のモック・Webhook の受け口）の出力は、各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/data-etl-cloudrun/capture.js`。色も実際の出力のまま）。
  - **3 つのミスは本当に起きたもの** です（実行とテストで見つけ、直した後の結果も実際の実行結果）。
    1. **最後のページ**：ページ送りのループが、最後のページ（`next_cursor` がない）を取った後、受注に足す前に抜けていた → 13 ページ目の 6 件が入らず、API の件数（`total`）との突き合わせで「取得 1,200 件・API の件数 1,206 件」の失敗 → 取ったページを必ず足してから、最後のページならやめる。
    2. **二重の取り込み**：同じ日をもう一度実行すると（Cloud Run の再試行・手での取り直し）、`raw_ec.orders` に全部もう一度追加され **2,412 行**（受注は 1,206 件）→ 作業用のテーブル（`orders_stage`）を毎回入れ替えてから、受注番号で `MERGE`（新しい更新だけを反映し、ない受注は追加）。2 回続けて実行しても 1,206 行。
    3. **成功のふり**：物流会社の CSV がまだ S3 にない日（`NoSuchKey`）に、例外をログに書いて `return 0` → 終了コード 0 で、Cloud Run には成功と記録され、`#data-alerts` への通知もない（足しておいた失敗のテストで `assert 0 == 1`）→ `ops.job_runs` に FAILED と理由を書き、Slack の Incoming Webhook で通知して終了コード 1（Cloud Run は失敗として記録し、1 回だけ再試行）。
  - 使ったもの：Python 3.12.16（`movie-work/toolchains`）・requests 2.34.2・boto3 1.44.23・moto 5.2.7（`moto_server`）・python-dotenv 1.2.4・DuckDB 2.0.1・sqlglot 30.40.0・tzdata 2026.6・pytest 9.2.0。
- **ローカルの検証環境について**
  - この PC には Google Cloud・AWS・Slack のアカウントがないため、外とのやり取りは開発用のものに置き換えて実際に動かしています：EC 基盤の API は `devtools/mock_ec_api.py`（架空の受注を日ごとに作り、本物と同じく 100 件ずつ・`total` と `next_cursor` を返す）、物流会社の S3 は moto（`moto_server`、boto3 からは本物の S3 と同じ API）、Slack の Webhook は `devtools/mock_webhook.py`（届いた通知を表示する受け口）。
  - BigQuery への書き込みは `.env` の `BQ_LOCAL=1` のとき自作の `tools/bq_local.py`（BigQuery の SQL を sqlglot で DuckDB に変換して実行。`MERGE` も同じ文で確かめています）、それ以外は `google-cloud-bigquery` のクライアント（`etl/warehouse.py` の `BigQueryWarehouse`）。本番のクライアントの側は、この PC では動かしていません。
  - Cloud Run の上で出す 1 行 1 件の JSON のログ（`etl/logs.py`）は、ローカルで `CLOUD_RUN_JOB`・`CLOUD_RUN_EXECUTION` を Cloud Run と同じ名前で設定して実際に出したものです。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。
  - **Google Cloud のコンソール**（Cloud Run のジョブの一覧・ジョブの詳細の履歴／ログ／YAML、Cloud Scheduler の一覧）は再現です（`public/shared/gcp/`。コンソールはログインが必要で、公開されている情報だけで作っています）。ロゴとタブのアイコンは Google の公開しているファイル（`tools/favicons.js`）。**ログの各行と重要度・YAML（`deploy/job.yaml`）・実行の記録（`ops.job_runs`）** は実際に動かしたもの。実行の ID（`mihon-etl-daily-6q8vz`）・作成日時・期間・ユーザー・ログの時刻のミリ秒は再現です。コンテナのビルドとデプロイ（`deploy/deploy.ps1`）は動画では中身を見せるだけで、実行していません。
  - 出力の時刻（ログの `HH:MM:SS` とモックの記録）は、その場面の画面の時刻に合わせて動かしています（行と行の間の秒数はそのまま）。ターミナルの名前と作業フォルダーのパス（実際の作業フォルダーを `C:\dev\mihon-etl` と表示）。
  - 時間のかかるコマンド（`pytest`：約 20〜30 秒。moto がリクエストを中継するため）の待ち時間は短くしています（出力は実行時のまま）。

## ぼかし（編集でかけたもの）

ありません。データに人の名前・連絡先はありません。Webhook の URL はローカルの受け口（`127.0.0.1:4793`）で、本番の URL とトークンは Secret Manager から渡す形にして、動画には出していません。アドレスバーはコンソールの URL（架空のプロジェクト `mihon-dwh-dev`）だけです。

## データについて

- 受注（11/3 は 1,206 件・11/2 は 1,315 件）と配送状況（655 件・667 件）は、`devtools/mock_ec_api.py` と `devtools/seed_s3.py` が対象日から決まった乱数の種で作る架空のデータです。

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/data-etl-cloudrun/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件と構成 | VS Code | README（Scheduler → Cloud Run ジョブ → API と S3 → BigQuery・実行の記録・通知）→ 設計（冪等・失敗は失敗として終わる・件数の突き合わせ・日本時間の「前日」）→ 設定 → 実行の記録と通知 → 書き込み口 | |
| 2 抽出と読み込み | VS Code | 受注 API のページ送りを入力 → 物流会社の S3 → API のモック → 本体 → 3 つのモックを起動 → CSV を置く・テーブルを作る → 取り込み | **最後のページ**：1,200 / 1,206 件（API には 13 回取りに行っている）→ 足してからやめる → 1,206 件・655 件 → テーブルの一覧 |
| 3 再実行しても二重にしない | VS Code | 同じ日をもう一度 | **二重の取り込み**：2,412 行 → `MERGE` の SQL を入力 → 作業用のテーブルに入れ替えて MERGE → 2 回実行しても 1,206 行 → テスト 2 件合格 |
| 4 失敗を記録して通知する | VS Code | 11/2 の分（CSV がまだない日） | **成功のふり**：`NoSuchKey` で終了コード 0・通知なし → 失敗のテスト（`assert 0 == 1`）→ 記録・通知・終了コード 1 → `#data-alerts` に届く → `ops.job_runs` → CSV が届いて成功 → 3 件合格 |
| 5 Cloud Run ジョブと Scheduler | VS Code・Chrome | JSON のログ → Dockerfile → `job.yaml`（再試行 1 回・サービスアカウント・シークレット）→ `deploy.ps1`（時刻の帯）→ コンソールのジョブ（履歴・ログ・YAML）→ Cloud Scheduler（毎日 5:30・Asia/Tokyo）→ 実行の記録 | |

チャプター：0:00 オープニング／0:05 要件と構成／0:50 抽出と読み込み／2:21 再実行しても二重にしない／4:27 失敗を記録して通知する／6:05 Cloud Run ジョブと Scheduler

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
