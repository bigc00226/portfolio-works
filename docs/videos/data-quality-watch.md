# 制作プロセス デモ — 自主開発（データ品質とクエリの費用の監視）データ品質の監視（件数・重複・NULL・到着の遅れ・クエリの費用）

> 一覧ページ（`/`）と再生ページ（`/watch/data-quality-watch`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/data-quality-watch/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 10 秒です。画面の時刻は 2026/11/15 7:10 から 8:31 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、架空の生活雑貨チェーン「みほん生活館」の DWH（BigQuery）で、**データ品質の監視** を Python で作ります。作るものは次のとおりです。

- **チェックの設定**（`checks.yaml`）：テーブルごとに、日付の列・件数の許容幅（±30%）・重複を見るキー・NULL を許さない列。確かめる日は「前日（日本時間）」
  - `raw_ec.orders`（受注。取り込み `mihon-etl-daily` が毎朝 5:30 に前日の分を入れる）
  - `raw_carrier.shipments`（配送状況。物流会社の S3 から、同じ取り込みで）
  - `marts.kpi_daily_sales`（日別の売上。Dataform が毎朝 6:00 に作る）
- **チェック**（`dqwatch/checks.py`）：到着（確かめる日の行があるか）・件数（ふだんと比べて）・重複・NULL
- **結果のテーブル**（`ops.dq_results`）：1 チェック 1 行（実行の時刻・対象日・チェック・テーブル・成否・詳細）。`target_date` で分割
- **クエリの費用**（`sql/cost_by_user.sql`・`dqwatch/cost.py`）：`INFORMATION_SCHEMA.JOBS`（ジョブの履歴）から、利用者（サービスアカウント）ごと・日ごとの課金バイトと費用の目安。ダッシュボードはデータソースごとにサービスアカウントを分けているので、ダッシュボードごとにわかる。1 日の上限（100 GiB）を超えたら通知
- **通知**（`dqwatch/notify.py`）：失敗と上限を超えた費用を、Slack の Incoming Webhook で `#data-alerts` へ（URL は Secret Manager から環境変数で渡す）
- **実行**（`deploy/job.yaml`・`Dockerfile`）：Cloud Run ジョブ `mihon-dq-watch` をサービスアカウント `dq-watch` で動かし、毎朝 7:00 に Cloud Scheduler が起動
- **バックテスト**（`python -m dqwatch.main backtest`）：過去の日付でチェックを動かし、失敗する日を数える（しきい値を決める前に、誤報がどれだけ出るか確かめる）

チェック・バックテスト・ジョブの履歴の集計で 3 つのミスを見つけて直します。
会社・注文・会員・ジョブは **すべて架空** です（「みほん生活館」という名前は Web で検索して、同じ名前の実在の会社・店がないことを確かめました）。

**設計（checks.yaml・結果のテーブル）→ 件数のチェック（バックテスト）→ 到着の遅れ（確かめる日）→ クエリの費用（ジョブの履歴）→ BigQuery で確かめる**

## 最初に確認していただきたいこと（本物と再現）

- **BigQuery（Google Cloud）・Cloud Run・Slack では動かしていません。** Google Cloud と Slack のアカウントが必要なためです。
  - クエリは、自作の **bq_local**（DuckDB の上で BigQuery の SQL を sqlglot で変換して動かす）で実行しています。`.env` の `BQ_LOCAL=1` で `dqwatch/warehouse.py` が bq_local を使い、ないときは `google-cloud-bigquery` で BigQuery に接続します（クエリのパラメータ・`load_table_from_json` で書き込み）。BigQuery につなぐ側は動画の中では動かしていません。
  - **画面の時刻と CURRENT_DATE()**：ターミナルの各コマンドは、画面の時刻（例：`2026-11-15 07:43:20+09:00`）を bq_local に渡して実行しています（環境変数 `BQ_NOW`。`CURRENT_TIMESTAMP()`・`CURRENT_DATE()` がその時刻になる）。`CURRENT_DATE()` はタイムゾーンを書かないと UTC の日付、`CURRENT_DATE("Asia/Tokyo")` は日本時間の日付になるのは、BigQuery と同じです。2 つめのミスは、この違いで本当に起きた結果です。
  - **`INFORMATION_SCHEMA.JOBS`**：bq_local は、`` `region-asia-northeast1`.INFORMATION_SCHEMA.JOBS `` を、開発用に作ったジョブの履歴のテーブルに読み替えます。列の名前と型（`creation_time`・`user_email`・`job_type`・`statement_type`・`parent_job_id`・`total_bytes_billed`・`cache_hit` など）は BigQuery のビューに合わせています。中身は架空です（下の「データについて」）。
  - **通知**：Slack ではなく、自作の受け口 `devtools/mock_webhook.py`（`127.0.0.1:4795`）に、Incoming Webhook と同じ形（`{"text": …}` の POST）で送っています。ターミナルの「webhook」タブに出ているのは、その受け口が受け取った本文です。
- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/data-quality-watch/project/` が完成形です。動画の途中の状態は `stages.js` が作ります（3 つのミスが残っている最初の版 → 順に直す）。
    - VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です。
    - 入力し終えると、実際に動かしたその段階のファイルと同じになります（再生中に照合しています）。
  - **ターミナルの出力**：各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/data-quality-watch/capture.js`。色も実際の出力のまま）。実行したのは次のコマンドです。
    - `python devtools/mock_webhook.py`（通知の受け口）
    - `python -m devtools.make_dwh`（開発用の DWH とジョブの履歴。`--skip-load 2026-11-15` でその朝の取り込みが動かなかった状態に）
    - `python tools/bq_local.py apply sql/ddl/ops.sql`
    - `python -m dqwatch.main backtest <テーブル> --to 2026-11-14 --days 28`・`python -m dqwatch.main checks`・`python -m dqwatch.main cost`・`python -m dqwatch.main`（チェックと費用の両方を動かし、通知は 1 回）
  - **3 つのミスは、本当に起きた結果** です（直した後の結果も実際の実行結果）。
    1. **週末の誤報（件数を前の日と比べていた）**
       - ミス：件数のチェックを「前の日の件数から ±30%」で書いていた。受注の過去 28 日（10/18〜11/14）のバックテストで **10 日が失敗**。土曜（平日の 1.6 倍ほど）と月曜（前の日が日曜）が毎週失敗し、EC サイトが半日止まった 10/29（61 件）の翌日の 10/30 も、61 件と比べて失敗した。毎週 2 回は誤報が届く。
       - 修正：同じ曜日の過去 4 週の件数の **中央値** と比べる（`statistics.median`。中央値なので、過去に 10/29 のような日があっても基準がずれない）。
       - 結果：失敗は本当の異常の 10/29 の 1 日だけ（61 件・基準 150・-59%）。配送状況のバックテストも失敗 0 日。
    2. **確かめる日（CURRENT_DATE() が UTC）**
       - ミス：確かめる日を `DATE_SUB(CURRENT_DATE(), INTERVAL 1 DAY)` と書いていた（コメントは「前日（日本時間）」）。11/15 の朝、取り込みが動かなかった状態でチェックすると、**10 件とも成功** し、`#data-alerts` にも何も届かなかった。対象日は 2026-11-13：日本時間の 7:43 は UTC ではまだ 11/14 の 22:43 なので、「前日」が 11/13 になっていた。バックテストは日付を渡すので、この式を通らず気づかなかった。
       - 修正：`CURRENT_DATE("Asia/Tokyo")`。
       - 結果：対象日 2026-11-14 で、受注・配送状況・日別の売上の到着と件数が失敗（失敗 5）。`#data-alerts` に 5 件の通知。取り込みを動かしたあとは 10 件とも成功（件数は同じ曜日の中央値と比べて +0%）。
    3. **二重に数えた費用（親のスクリプトの行）**
       - ミス：ジョブの履歴をそのまま足していた。取り込みは 1 日 1 回のスクリプト（約 60 GiB）なのに、11/14 の分が **126 GiB**（ジョブは 7 日で 35）で上限を超えた。コンソールでその日の取り込みのジョブを見ると、親のジョブ（`statement_type` が `SCRIPT`）の 63.08 GiB は、子のジョブ 4 つ（0.01・0.01・63.05・0.01 GiB）の合計だった。
       - 修正：`AND statement_type != "SCRIPT"`（親のスクリプトの行は、子のジョブの合計）。BigQuery のドキュメントにも、費用を集計するときは SCRIPT の行を除かないと二重に数えると書かれています（下の「参考にした資料」）。
       - 結果：取り込みは 1 日 63 GiB（ジョブ 28）で上限の内。上限を超えたのは販促ダッシュボード（11/14 に 680 GiB）だけで、`#data-alerts` への通知は 2 件 → 1 件。
  - 使ったもの：Python 3.12.16（uv で作った仮想環境）、duckdb 2.0.1、sqlglot 30.40.0、PyYAML 6.0.4、python-dotenv 1.2.4、tzdata 2026.6。`requirements.txt` の `google-cloud-bigquery` 3.47.2 は本番用で、ローカルでは入れていません。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。
  - **BigQuery のコンソール** は再現です（`public/shared/gcp/`）。テーブル・スキーマ・詳細（分割）・クエリの結果は、ローカルで実際に作ったものです（`capture.js` が同じクエリを bq_local で実行 → `RUNS.meta.console`）。
  - 販促ダッシュボードのクエリの本文（`raw_web.events` を日付で絞らずに読む）は架空のジョブの履歴の値で、Looker Studio では動かしていません。`raw_web.events` は空のテーブルだけです。
  - 本番の運用（Cloud Scheduler・Cloud Run ジョブ・Secret Manager・サービスアカウントの権限）は README・`deploy/job.yaml` に書いた設計で、動画の中では動かしていません。
  - 費用の概算はオンデマンドの単価の例（1 TiB あたり 6.25 ドル。`checks.yaml` の `usd_per_tib`）で計算しています。単価はロケーションと契約で違うので、本番では請求の明細の値に合わせる前提です。
  - ターミナルの名前と作業フォルダーのパスは変えています（実際の作業フォルダーを `C:\dev\mihon-dq-watch` と表示）。

## ぼかし（編集でかけたもの）

ありません。会員番号・注文番号は架空、メールアドレスは `example.invalid` とサービスアカウント（架空のプロジェクト `mihon-dwh-dev`）です。

## データについて

- `devtools/make_dwh.py` は、決まった乱数の種（受注 20261115・ジョブ 1108）から、開発用の DWH を `data/bq_local.duckdb` に作ります。
  - 受注 2026/09/13〜11/14（平日 145〜165 件・土日 235〜265 件。10/29 は EC サイトが半日止まった日で 61 件）：11,428 行
  - 配送状況：10,511 行、日別の売上：63 日
  - `--skip-load 2026-11-15` は、11/15 の朝の取り込みが動かなかった状態（11/14 の分がない）を作ります。結果のテーブル `ops` は消しません。
- ジョブの履歴（11/08〜11/14 の 7 日分・762 件）：
  - 取り込み（`etl-runner`）：毎朝のスクリプトの親のジョブと、子のジョブ 4 つ（MERGE 2 つ・CREATE TABLE AS SELECT 57〜64 GiB・INSERT）
  - Dataform（`dataform-runner`）・品質チェック（`dq-watch`）・経営ダッシュボード（`looker-exec`）
  - 販促ダッシュボード（`looker-promo`）：キャッシュの効かないクエリが 1 回 52〜60 GiB、ほかはキャッシュ
  - 分析の 2 人（`k.sato@example.invalid`・`m.tanaka@example.invalid`。平日だけ）

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/data-quality-watch/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 設計 | VS Code | README（権限）→ `checks.yaml` → `main.py` → `notify.py` → `job.yaml` → `checks.py`（件数のチェックを、前の日と比べる形で入力）→ 開発用のデータの説明 → 通知の受け口 → 開発用の DWH → `ops.dq_results` を作る | |
| 2 件数のチェック | VS Code | バックテストの仕組み → 受注の 28 日で失敗 10 日（土曜と月曜・10/30）→ 同じ曜日の過去 4 週の中央値に → 失敗は 10/29 だけ → 配送状況も 0 日 | **前の日と比べていた** → 同じ曜日の中央値 |
| 3 到着の遅れ | VS Code | チェック（11/13・10 件成功）→ 取り込みが動かなかった状態 → それでも 10 件成功・通知なし → 対象日が 11/13 → `CURRENT_DATE("Asia/Tokyo")` → 失敗 5・通知 5 件 → 取り込みを動かして 10 件成功 | **CURRENT_DATE() が UTC** → 日本時間 |
| 4 クエリの費用 | VS Code・Chrome（BigQuery は再現） | 費用の SQL → 販促ダッシュボード 680 GiB と取り込み 126 GiB が上限を超えた → コンソールで取り込みのジョブ（親 63.08 GiB = 子の合計）→ SCRIPT を除く → 取り込み 63 GiB → 通知は 1 件 → まとめて実行 | **親のスクリプトの行も足していた** → SCRIPT を除く |
| 5 BigQuery で確かめる | Chrome（画面は再現） | `ops.dq_results`（スキーマ・詳細の分割）→ 実行ごとの成功・失敗 → 販促ダッシュボードのクエリ（日付の絞り込みがない）→ 担当への連絡の内容 | |

チャプター：0:00 オープニング／0:05 設計（checks.yaml・結果のテーブル）／2:08 件数のチェック（バックテスト）／3:30 到着の遅れ（確かめる日）／4:39 クエリの費用（ジョブの履歴）／6:14 BigQuery で確かめる

## 参考にした資料

- BigQuery の `INFORMATION_SCHEMA.JOBS`（列の名前と意味。費用の集計では `statement_type` が `SCRIPT` の行を除かないと二重に数える。子のジョブは `parent_job_id` を持つ）：https://docs.cloud.google.com/bigquery/docs/information-schema-jobs 、https://docs.cloud.google.com/bigquery/docs/info-schema-troubleshoot
- `CURRENT_DATE` のタイムゾーン（省略すると UTC）は BigQuery の日付関数のドキュメントのとおりです。

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
