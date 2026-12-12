# 制作プロセス デモ — 自主開発（取引先から届くファイルの取り込み）取引先ファイルのイベント駆動の取り込み（Cloud Storage → Cloud Run・スキーマの検証・隔離と再処理）

> 一覧ページ（`/`）と再生ページ（`/watch/data-gcs-ingest`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/data-gcs-ingest/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 30 秒です。画面の時刻は 2026/11/15 19:10 から 20:21 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、架空の生活雑貨チェーン「みほん生活館」に取引先が送ってくる **納品予定（ASN）の CSV** を、Cloud Storage への到着をきっかけに **Cloud Run 関数** で取り込みます。作るものは次のとおりです。

- **構成**：取引先が `gs://mihon-supplier-inbox/<取引先>/` に CSV を置く → Eventarc（`google.cloud.storage.object.v1.finalized`）→ Cloud Run 関数 `ingest-asn`（`main.py` の `on_finalize`）→ BigQuery
- **設定**（`sources.yaml`）：取引先（バケットのフォルダー）ごとの取り込み先と文字コード、取り込み先のスキーマ（見出し・列・型・必須・形式）
- **取り込み**（`ingest/load.py`・`ingest/parse.py`）：イベントの世代（generation）のファイルを読み、1 行ずつスキーマと照らす
  - 正しい行 → `raw_supplier.asn`（納品予定日で分割。`_source`・`_file`（`gs://…#世代`）・`_row`・`_loaded_at` 付き）
  - 不正な行 → `raw_supplier.quarantine`（行番号・理由・元の値）。文字コードや見出しが合わないときはファイル全体（行番号 0）
  - 1 回の処理ごとに `ops.ingest_log` に 1 行
- **再処理**（`python -m ingest.reprocess <ファイル>`）：原因を直したあと、隔離した行をいまのスキーマで照らし直して、通った行を取り込む。ファイル全体の隔離は、そのファイルをいまの設定で取り込み直す
- **デプロイ**（README）：`gcloud run deploy ingest-asn --source . --function on_finalize …` と `gcloud eventarc triggers create …`（動画の中では実行していません）

取り込みの結果・隔離・取り込みの記録で 3 つのミスを見つけて直します。
会社・取引先・商品は **すべて架空** です（「みほん生活館」という名前は Web で検索して、同じ名前の実在の会社・店がないことを確かめました）。

**設計（Cloud Storage → Eventarc → Cloud Run）→ 不正な行（隔離と再処理）→ 文字コード（Shift_JIS）→ 同じイベントが 2 回（冪等な取り込み）→ BigQuery で確かめる**

## 最初に確認していただきたいこと（本物と再現）

- **Cloud Storage・Eventarc・Cloud Run・BigQuery（Google Cloud）では動かしていません。** Google Cloud のアカウントが必要なためです。
  - **関数は、本物のローカルのサーバーで動かしています**：Google の `functions-framework`（Python 版 3.10.3。Cloud Run 関数のローカルの実行と同じもの）の `functions-framework --target on_finalize --signature-type cloudevent`。ターミナルの「functions」タブの出力（起動の表示・関数の出力・例外のときの Flask のトレースバック・アクセスの記録）は、そのサーバーの実際の出力です。
    - アクセスの記録とエラーの記録の時刻だけは、実際に動かした時刻ではなく画面の時刻に置き換えています（`capture.js`）。
  - **Cloud Storage と Eventarc の代わり** は、自作の `devtools/gcs_local.py` です。
    - `upload`：ファイルを `data/gcs/<バケット>/<名前>#<世代>` に置き（世代は Cloud Storage と同じく作成時刻のマイクロ秒）、`google.cloud.storage.object.v1.finalized` の CloudEvent（バイナリモード：属性は `ce-` のヘッダー、data はオブジェクトのメタデータの JSON）を関数に POST します。
    - `retry`：2xx が返らなかったイベントを送り直します（Eventarc の再送の代わり。本物は時間をおいて自動で送り直します）。
    - `redeliver`：最後のイベントを、同じイベント ID でもう一度送ります（Eventarc の届け方は「少なくとも 1 回」なので、同じイベントが 2 回届くことがある）。
    - イベント ID は Pub/Sub のメッセージ ID の形の架空の数字です。
  - **BigQuery の代わり** は、自作の **bq_local**（DuckDB の上で BigQuery の SQL を sqlglot で変換して動かす）です。`.env` の `BQ_LOCAL=1`・`GCS_LOCAL=1` で、`ingest/warehouse.py` と `ingest/storage.py` がローカルを使います。本番の側（`google-cloud-bigquery` の読み込みジョブ・`google-cloud-storage` で世代を指定して読む）は、動画の中では動かしていません。
  - **画面の時刻**：関数のサーバーは夜のあいだ動き続けるので、bq_local の `CURRENT_TIMESTAMP()` と gcs_local の世代は、`data/now.txt`（環境変数 `BQ_NOW_FILE`）に書いた画面の時刻を、そのつど読んでいます。
- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/data-gcs-ingest/project/` が完成形です。動画の途中の状態は `stages.js` が作ります（3 つのミスが残っている最初の版 → 順に直す）。
    - VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です。
    - 入力し終えると、実際に動かしたその段階のファイルと同じになります（再生中に照合しています）。
  - **ターミナルの出力**：各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/data-gcs-ingest/capture.js`。色も実際の出力のまま）。実行したのは次のコマンドです。
    - `functions-framework --target on_finalize --signature-type cloudevent --host 127.0.0.1`（コードを直すたびに起動し直す）
    - `python tools/bq_local.py apply sql/ddl/*.sql`
    - `python -m devtools.gcs_local upload samples/…`・`retry`・`redeliver`
    - `python tools/bq_local.py query sql/check/by_file.sql`・`sql/check/quarantine.sql`
    - `python -m ingest.reprocess <ファイル>`
  - **3 つのミスは、本当に起きた結果** です（直した後の結果も実際の実行結果）。
    1. **1 行の誤りで、ファイル全体が入らない**
       - ミス：`parse()` は不正な行を `bad` に入れるつもりで書いていたのに、`check_row` の `ValueError` を受けていなかった。取引先 A の 11/15 のファイル（118 行）のうち 3 行は担当者が Excel で直して保存した行で、37 行目の納品予定日 `2026/11/18` で例外が関数の外へ出て **500**。118 行が 1 行も入らず、Eventarc の再送（`retry`）も同じ失敗だった（本物の Eventarc は 2xx が返るまで、最大 24 時間送り直す）。
       - 修正：行ごとに例外を受け、不正な行は行番号・理由・元の値を付けて隔離、残りは取り込む。次の再送で **200：取り込み 115 行・隔離 3 行**。
       - 再処理：隔離の理由は、37・81 行目が日付の書き方（`2026/11/18`）、102 行目が JAN コードの `2.11E+12`（Excel の指数の表示のまま保存され、元の数字が消えている）。`2026/11/18` は日付として間違いなく読めるので受け付けるように直し、`python -m ingest.reprocess` で **37・81 行目を取り込み、102 行目は隔離のまま**（取引先に、正しい JAN で送り直してもらう）。
    2. **取引先 B のファイルが Shift_JIS**
       - ミス：どの取引先も UTF-8 だと思い込み、すべて `utf-8-sig` で読んでいた。取引先 B（11/15 から）のファイルは基幹システムの出力のままの Shift_JIS で、**ファイル全体が隔離された**（「文字コード：utf-8-sig として読めない（1 バイト目が 0x94）」。応答は 200 なので再送はされない）。VS Code で開いても文字化けしていた。
       - 修正：`sources.yaml` の取引先 B に `encoding: cp932`（Windows の Shift_JIS）、`load.py` は取引先の文字コードを `parse` に渡す。ファイル全体の隔離を再処理して **80 行** を取り込み、コンソールで品名が正しく読めていることを確かめた。
    3. **同じイベントが 2 回届くと、2 回入る**
       - ミス：取り込み先にも隔離にも、届くたびに行を足していた。同じイベントをもう一度送る（`redeliver`）と、取引先 B のファイルが **160 行**（同じ 80 行が 2 回）。
       - 修正：`write()` で、同じファイル（の世代。`_file`）の行を消してから入れる。もう一度届いても **80 行**（前の 160 行を消して 80 行を入れ直した）。何回届いても結果は同じ。
  - 使ったもの：Python 3.12.16（uv で作った仮想環境）、functions-framework 3.10.3（Flask 3.1.3・Werkzeug 3.1.9・cloudevents 1.12.0）、duckdb 2.0.1、sqlglot 30.40.0、PyYAML 6.0.4、python-dotenv 1.2.4、tzdata 2026.6。`requirements.txt` の `google-cloud-bigquery` 3.47.2・`google-cloud-storage` 3.18.1 は本番用で、ローカルでは入れていません。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。VS Code で Shift_JIS のファイルを開いたときの文字化けは、そのファイルを UTF-8 として読んだ表示（読めないバイトは `�`）です。
  - **BigQuery のコンソール** は再現です（`public/shared/gcp/`）。テーブル・スキーマ・詳細（分割・クラスタ）・クエリの結果は、ローカルで実際に作ったものです（`capture.js` が同じクエリを bq_local で実行 → `RUNS.meta.console`）。
  - 本番の構成（Eventarc のトリガー・サービスアカウントの権限・デプロイ）は README に書いた設計で、動画の中では動かしていません。
  - ターミナルの名前と作業フォルダーのパスは変えています（実際の作業フォルダーを `C:\dev\mihon-supplier-ingest` と表示）。

## ぼかし（編集でかけたもの）

ありません。取引先・発注番号・商品は架空です。

## データについて

- 取引先のファイル（`samples/`）は、動画の作成用のスクリプト `tools/snapshots/data-gcs-ingest/make_samples.py` が決まった乱数の種（20261115）から作った架空のものです。
  - 取引先 A（器・キッチン用品）：UTF-8・改行 LF。11/14 は 120 行（すべて正しい）、11/15 は 118 行（37・81 行目の納品予定日が `2026/11/18`、102 行目の JAN コードが `2.11E+12`）
  - 取引先 B（タオル・寝具）：Shift_JIS（cp932）・改行 CRLF・80 行
  - JAN コードは 2 で始まるインストアコード（実在の商品のコードにならない形）、発注番号は `PO-` と 8 桁
- 見出しは `発注番号,JANコード,品名,数量,納品予定日,納品先` です。

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/data-gcs-ingest/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 設計 | VS Code | README（構成・再処理・再送）→ `sources.yaml`（取引先・スキーマ）→ `main.py`（CloudEvent）→ `load.py`（世代を指定して読む・ファイル全体の隔離・記録）→ `parse.py`（最後の部分を入力）→ テーブルの DDL → 関数のサーバーを起動 → テーブルを作る → 取引先 A の 11/14 のファイル（120 行） | |
| 2 不正な行 | VS Code | 11/15 のファイル → 500（`ValueError: 納品予定日：'2026/11/18' …`）→ 再送も 500 → ファイルの 3 行 → 行ごとに隔離 → 再送で 115 行・隔離 3 行 → 隔離の理由 → `2026/11/18` を受け付ける → 再処理で 2 行を取り込み・1 行は隔離のまま | **1 行で全部が失敗** → 行ごとに隔離・再処理 |
| 3 文字コード | VS Code | 取引先 B のファイル → 取り込み 0 行・隔離 1 行（ファイル全体）→ 文字化け → `encoding: cp932` → 再処理で 80 行 | **Shift_JIS** → 取引先ごとの文字コード |
| 4 同じイベントが 2 回 | VS Code | 同じイベントをもう一度 → 160 行 → `write()`（同じファイルの行を消してから入れる）→ もう一度届いても 80 行 | **2 回入る** → ファイル（世代）ごとに入れ替える |
| 5 BigQuery で確かめる | Chrome（画面は再現） | `raw_supplier.asn`（スキーマ・分割とクラスタ）→ 取引先 B の品名 → `ops.ingest_log`（同じイベント ID が 3 回）→ 未解決の隔離（1 行） | |

チャプター：0:00 オープニング／0:05 設計（Cloud Storage → Eventarc → Cloud Run）／2:05 不正な行（隔離と再処理）／3:51 文字コード（Shift_JIS）／5:04 同じイベントが 2 回（冪等な取り込み）／6:24 BigQuery で確かめる

## 参考にした資料

- Eventarc のイベントの再送（Eventarc Standard は少なくとも 1 回届ける。2xx が返らないと、間隔を 10 秒から 600 秒まで延ばしながら送り直し、既定では 24 時間で破棄。同じイベントが重複して届くことがあるので、受け手は冪等に作る）：https://docs.cloud.google.com/eventarc/docs/retry-events
- Cloud Storage のイベントで関数を動かす手順（`gcloud run deploy --source . --function …`・`gcloud eventarc triggers create …`・必要な権限）：https://docs.cloud.google.com/run/docs/tutorials/trigger-functions-storage 、https://docs.cloud.google.com/functions/docs/calling/storage
- functions-framework（Python、Apache-2.0）：https://github.com/GoogleCloudPlatform/functions-framework-python

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
