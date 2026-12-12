# 制作プロセス デモ — 自主開発（FileMaker の業務データを分析基盤へ）FileMaker の見積を BigQuery へ（Data API・ポータルを外部キーを持つ子テーブルに）

> 一覧ページ（`/`）と再生ページ（`/watch/data-filemaker-sync`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/data-filemaker-sync/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 8 分 46 秒です。画面の時刻は 2026/11/12 7:00 から 8:24 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、架空の生活雑貨チェーン「みほん生活館」の法人営業が **FileMaker** で作っている見積（取引先・見積・見積明細）を、**FileMaker Data API** で取り出して **BigQuery** に毎時読み込みます。作るものは次のとおりです。

- **Data API のクライアント**（`fmsync/fm_client.py`、requests）：ログインしてトークンを受け取り、`_offset` と `_limit` でページ送りしてレコードを取る。`with` を抜けるときにログアウト
- **取り込み**（`fmsync/sync.py`）：取引先・見積・見積明細を、それぞれ BigQuery のテーブル `filemaker_raw.customers`・`quotes`・`quote_lines` に入れ替える
- **テーブルの定義**（`sql/ddl/filemaker_raw.sql`）：見積の画面のポータル「明細」は、`quote_id` で見積につながる子テーブル `quote_lines` に（主キー・外部キーは BigQuery の `NOT ENFORCED`）
- **取り込み後の確認**（`tools/check_load.py`）：FileMaker の件数と BigQuery の行数、外部キーの切れ、見積日の空、見積の合計金額と明細の金額の合計

確認・テスト・実行結果で 3 つのミスを見つけ、先にテストを書いてから直します。
会社・取引先・見積は **すべて架空** です（「みほん生活館」という名前は Web で検索して、同じ名前の実在の会社・店がないことを確かめました）。

**設計（Data API・API 用のレイアウト）→ ポータルの明細を取り込む → 日付の形式（dateformats）→ トークンの期限（952）→ BigQuery で確かめる**

## 最初に確認していただきたいこと（本物と再現）

- **FileMaker Server・FileMaker Pro は使っていません。** 相手にしたのは、**Claris が公開している Data API のガイドどおりに作った開発用の代わり（自作）** の `tools/fms_local.py` です。動画の中でも「開発用には、Claris の Data API ガイドどおりに動く代わりのサーバーを用意（自作）」と説明しています。
  - ガイドから取り入れた動き（いずれも Claris の公開ドキュメントで確かめたもの）
    - ログインは `POST …/databases/{database}/sessions`（Basic 認証）。トークンは応答の本文と `X-FM-Data-Access-Token` ヘッダーで返り、**最後に使ってから 15 分** で切れる。ログアウトは `DELETE …/sessions/{token}`
    - レコードの範囲は `_offset` と `_limit`（既定は 100 件）。ポータルの行は **既定で 50 行まで**（`_limit.<ポータル名>` で変えられる）
    - `dateformats`：0＝US（既定、MM/DD/YYYY）・1＝ファイルのロケール・2＝ISO 8601
    - エラーコード：952（Invalid FileMaker Data API token）・212（アカウント・パスワードが違う）・401（一致するレコードがない）など
    - 応答の形（`response.data[].fieldData`・`portalData`・`portalDataInfo` の `foundCount`／`returnedCount`、`messages[].code`）
  - 返すのは、このプロジェクトが使う一部だけです（レコードの範囲・1 件・`_find` の完全一致、ログイン・ログアウト）。スクリプトの実行・コンテナ・書き込みはありません。
  - **時刻** は `data/fms/now.txt` に書いた時刻（画面の時刻）から進めています。トークンの 15 分は、この時刻で数えた実際の結果です（8:05 の 952 は、7:12 に保存したトークンを最後に使ったのが 7:48 の確認で、15 分を過ぎていたため）。
  - 動画の中の FileMaker のデータベース（`mihon_houjin`）・API 用のレイアウト（`取引先_API`・`見積_API`・`明細_API`）・アカウント（`api_sync`）は、この代わりのサーバーの設定です。
- **ODBC** は、設計（`docs/design.md`）で「ドライバを入れる必要がある。Data API なら HTTPS だけで Cloud Run ジョブから呼べる」として選ばなかった方です。ODBC では動かしていません。
- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/data-filemaker-sync/project/` が完成形です。動画の途中の状態は `stages.js` が作ります（3 つのミスが残っている最初の版 → 順に直す）。
    - VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です。
    - 入力し終えると、実際に動かしたその段階のファイルと同じになります（再生中に照合しています）。
  - **ターミナルの出力**：各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/data-filemaker-sync/capture.js`。色も実際の出力のまま）。右のターミナル「fms-local」の要求ログも、そのとき代わりのサーバーが実際に出したものです。実行したのは次のコマンドです。
    - `python devtools/make_fm_data.py`（開発用の FileMaker のデータを作る）・`python tools/fms_local.py`（代わりのサーバー、ポート 4794）
    - `python -m fmsync.sync`・`python -m tools.check_load`
    - `python -m devtools.fm_get 見積_API --find 見積番号==… --portal-rows N --dateformats N`（Data API の応答を見る）
    - `python tools/bq_local.py apply|show|query|tables`・`python -m pytest`
  - **BigQuery** は、ローカルの `tools/bq_local.py`（自作。DuckDB の上で BigQuery の SQL を sqlglot で変換して動かす）で確認しました。`REQUIRED` の列、`PRIMARY KEY`・`FOREIGN KEY … NOT ENFORCED`（記録するだけで確かめない）もこの中で扱っています。本番用には `google-cloud-bigquery` で読み込む `BigQueryWarehouse` も書いていますが、Google Cloud には接続していません。
  - **3 つのミスは、本当に起きた結果** です（確認とテストで見つけ、直した後の結果も実際の実行結果）。
    1. **ポータルの行は 50 行まで**
       - ミス：最初の版は、見積のレイアウトのポータル「明細」から明細を取り出していた。取り込みは「見積 1,248 件（ポータル「明細」14,623 行）」で止まらずに終わったが、確認で **quote_lines が FileMaker の 14,736 行より 113 行少ない**、**合計金額が合わない見積が 3 件**（Q2603-028・Q2607-057・Q2611-004、いずれも明細 50 行）と分かった。Data API の応答を見ると `portalDataInfo` が `foundCount 63 / returnedCount 50`。
       - 修正：明細は、ポータルではなく明細のレイアウト（`明細_API`）から、ページ送りで全件を取る（フィールド名の「見積明細::」を外し、見積番号を外部キーに）。
       - 結果：明細 14,736 行（500 件ずつ 30 ページ）。確認はすべて OK。明細の多い見積はホテルの 118・82・63 行。
    2. **日付の形式**
       - ミス：月ごとの集計で、見積 1,248 件が **すべて月が NULL の 1 行** になった。Data API の日付は既定で `03/10/2026`（MM/DD/YYYY）なのに、FileMaker の画面と同じ `YYYY/MM/DD` として読み、読めない値を `None` にしていたため、見積日がすべて空だった（エラーにならなかった）。
       - 修正：先にテスト（ISO 8601 の日付を読める・読めない日付はエラー）を書くと 4 件失敗。レコードを取るときはいつも `dateformats=2`、`to_date` は ISO 8601 だけを読み、読めない値は `ValueError`。取り込み後の確認に「見積日が空の見積がないこと」を足した。
       - 結果：テスト 7 件合格。月ごとの集計は 2025-11 から 2026-11 の 13 行。
    3. **トークンの期限**
       - ミス：最初の版は、受け取ったトークンをファイルに保存して次の実行でも使い、ログアウトしなかった。8:05 の回（本番では毎時 5 分）で `FileMakerError 952`（HTTP 401、Invalid FileMaker Data API token）で止まった。最後に使った 7:48（取り込み後の確認）から 15 分を過ぎていた。
       - 修正：先にテスト（途中で時計を 16 分進めても最後まで取り、最後はログアウト）を書くと失敗（952）。実行ごとにログインし、`with` を抜けるときにログアウト。途中で切れたら（952）ログインし直して 1 回だけやり直す。
       - 結果：テスト 8 件合格。取り込みは「ログイン → 34 回の取得 → ログアウト」。確認はすべて OK。
  - 使ったもの：Python 3.12.16（uv で作った仮想環境）、requests 2.34.2、python-dotenv 1.2.4、pytest 9.2.0、duckdb 2.0.1、sqlglot 30.40.0（`requirements*.txt` のとおり）。google-cloud-bigquery 3.47.2 は本番用に書いているだけで、動画の中では使っていません。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。
  - **BigQuery のコンソール** は再現です（`public/shared/gcp/`。ログインが必要で、公開されている情報だけで作っています）。
    - タブのアイコンは Google の公開しているファイルです（`tools/favicons.js`）。
    - **テーブルのスキーマ・プレビュー・クエリの結果は、ローカルで実際に取り込んだもの** です（`tools/snapshots/_data/console_data.py` → `RUNS.meta.console`）。処理したバイト数は、bq_local が、使う列の実際の値から BigQuery のデータサイズの決まりで計算した値です。
    - プロジェクト ID（`mihon-dwh-dev`）・ジョブの情報は架空・再現です。
  - ターミナルの名前と作業フォルダーのパスは変えています（実際の作業フォルダーを `C:\dev\mihon-fm-sync` と表示）。

## ぼかし（編集でかけたもの）

ありません。パスワードは開発用の代わりのサーバーのもの（`dev-only-password`）で、取引先は「見本」で始まる架空の名前です。

## データについて

- `devtools/make_fm_data.py` は、決まった乱数の種（20261112）から開発用の FileMaker のデータを作ります。
  - 取引先 64 件（業種：宿泊・飲食・介護・医療など）
  - 見積 1,248 件（2025/11/04〜2026/11/11）、見積明細 14,736 行
  - 明細が 50 行を超える見積は 3 件だけ（ホテルの客室用で 63・82・118 行）
- テストは、テストごとに別のフォルダーで代わりのサーバーを空いているポートで起動し、時計を進めて 15 分の期限を確かめます。

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/data-filemaker-sync/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 設計 | VS Code | README → 設計（ODBC と Data API・API 用のレイアウト・Data API の決まり）→ 設定 → クライアント（ページ送り・トークンの保存）→ 日付 → テーブルの定義（主キー・外部キー）→ 開発用のデータと代わりのサーバー → テーブルを作る | |
| 2 ポータルの明細 | VS Code | 取り込み（ポータルの明細 14,623 行）→ 確認 NG（113 行少ない・合計金額 3 件）→ Data API の応答（`foundCount 63 / returnedCount 50`）→ 明細のレイアウトから全件 → すべて OK | **ポータルは 50 行まで** → 明細_API からページ送り |
| 3 日付の形式 | VS Code | 月ごとの集計が NULL の 1 行 → 応答の日付は `03/10/2026` → `dateformats=2` で `2026-03-10` → テストを入力 → 4 件失敗 → `to_date`・`dateformats=2`・確認を足す → 7 件合格 → 13 か月 | **MM/DD/YYYY を YYYY/MM/DD と読み NULL に** → ISO 8601 だけ・読めなければエラー |
| 4 トークンの期限 | VS Code | 8:05 の回が 952 で止まる → テストを入力 → 失敗 → 実行ごとにログイン・最後にログアウト・952 で 1 回だけやり直す → 8 件合格 → 取り込み・確認 OK | **トークンの使い回し** → 実行ごとにログイン |
| 5 BigQuery で確かめる | Chrome（画面は再現） | `filemaker_raw` のテーブル → `quote_lines` のスキーマ（REQUIRED）とプレビュー → 見積・取引先・明細を結合して明細の多い見積 | |

チャプター：0:00 オープニング／0:05 設計（Data API・API 用のレイアウト）／1:19 ポータルの明細を取り込む／3:03 日付の形式（dateformats）／5:58 トークンの期限（952）／8:10 BigQuery で確かめる

## 参考にした公開ドキュメント（Claris）

- レコードの範囲を取得する（`_offset`・`_limit`・ポータルの `_limit.<ポータル名>`・`dateformats`）：https://help.claris.com/en/data-api-guide/content/get-range-of-records.html
- データベースのセッションにログインする（トークン・15 分）：https://help.claris.com/en/data-api-guide/content/log-in-database-session.html
- データベースのセッションからログアウトする：https://help.claris.com/en/data-api-guide/content/log-out-database-session.html
- FileMaker のエラーコード（952・212・401）：https://help.claris.com/en/pro-help/content/error-codes.html

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
