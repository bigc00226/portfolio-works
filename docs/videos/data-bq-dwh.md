# 制作プロセス デモ — 自主開発（小売・EC の会社の業務データ基盤向け）業務データを集める BigQuery のデータ基盤（パーティション分割・クラスタリング・費用の見積もり）

> 一覧ページ（`/`）と再生ページ（`/watch/data-bq-dwh`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/data-bq-dwh/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 13 秒です。画面の時刻は 2026/11/02 07:00 から 08:27 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、架空の生活雑貨チェーン「みほん生活館」（店舗 12・オンラインストア）の業務データを BigQuery に集めるデータ基盤の **核心部分** を再生します。
会社・店舗・商品・受注・会員番号は **すべて架空** です（「みほん生活館」という名前は Web で検索して、同じ名前の実在の会社・店がないことを確かめました）。

**要件と層の設計 → 基幹のダンプを取り込む → 集計テーブル（パーティション・クラスタリング）→ レポートのクエリと費用 → 動作確認**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/data-bq-dwh/project/`（完成形）と、動画の途中の状態（3 つのミスが残っている最初の版から順に直す）を作る `stages.js`。VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です（入力し終えると、実際に動かしたその段階のコードと同じになります。再生中に照合しています）。
  - **ターミナルの出力**：`bq_local.py apply / query / show / tables`・`python -m loader.load_core …`・`pytest`・`Select-String …` の出力は、各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/data-bq-dwh/capture.js`。色も実際の出力のまま）。
  - **3 つのミスは本当に起きたもの** です（実行とテストで見つけ、直した後の結果も実際の実行結果）。
    1. **ゼロ日付**：未発送の受注の `shipped_at` が MySQL のゼロ日付（`0000-00-00 00:00:00`）で、`datetime.fromisoformat()` が `ValueError: year 0 is out of range` → CSV では空（BigQuery では NULL）にする。
    2. **時刻の帯のない DATETIME**：基幹の DATETIME（日本時間の時刻）を時刻の帯なしで CSV に書くと、BigQuery（ここではローカルの検証環境）は UTC として読む → 15 時以降の受注が翌日の営業日になり、基幹の日次締めとの突き合わせテストで **9,487 件の日 × 店舗が合わない**（10/31 のオンラインストアは締め 1,287,620 円・DWH 753,450 円）→ 日本時間の時刻として読み、`+09:00` を付けて書く。
    3. **パーティションの絞り込み**：Looker Studio のレポートのクエリが `FORMAT_DATE('%Y-%m', sales_date)` で比べていて、パーティション フィルタ必須のテーブルで `Cannot query over table … without a filter over column(s) 'sales_date' that can be used for partition elimination` → 日付の範囲（`sales_date >= @month_start AND sales_date < DATE_ADD(@month_start, INTERVAL 1 MONTH)`）で、730 パーティションのうち 31 だけを読む。
  - 使ったもの：Python 3.12.16（`movie-work/toolchains`）・DuckDB 2.0.1・sqlglot 30.40.0・tzdata 2026.1・pytest 9.2.0。
- **BigQuery について（ローカルの検証環境）**
  - この PC には Google Cloud のアカウントがないため、BigQuery の SQL は自作の `tools/bq_local.py` で確かめています：BigQuery の方言の SQL を sqlglot で DuckDB の SQL に変換して実行し、DDL のパーティション分割・クラスタリング・OPTIONS（`require_partition_filter` など）はカタログに残して BigQuery と同じ規則（パーティションの列を関数で包むと絞り込めない・フィルタ必須のテーブルは同じ文面のエラー）で確かめます。
  - **dry run の読み取り量** は、BigQuery のオンデマンド料金の数え方（参照する列だけ・パーティションのフィルタで残るパーティションだけ・列の型ごとの論理サイズ：INT64 / FLOAT64 / DATE / DATETIME / TIMESTAMP は 8 バイト、NUMERIC は 16、BOOL は 1、STRING は 2 ＋ UTF-8 のバイト数、テーブルごとに最小 10 MB）で、実際のデータから計算した見積もりです。クラスタリングで読み飛ばせる分は BigQuery でも実行するまで分からないため、見積もりには入れていません。
  - 時刻の帯のない TIMESTAMP の文字列を UTC として読むのは、BigQuery の読み込みと同じ動きです（DuckDB のセッションを UTC にして再現）。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。
  - **Google Cloud のコンソール**（BigQuery Studio：エクスプローラ・クエリの編集・検証・結果・ジョブ情報・テーブルの詳細とプレビュー）は再現です（`public/shared/gcp/`。コンソールはログインが必要で、公開されている情報だけで作っています）。ロゴとタブのアイコンは Google の公開しているファイル（`tools/favicons.js`）。**表示している行数・パーティションの数・論理バイト数・プレビュー・クエリの結果・エラーの文面・処理されたバイト数** は、ローカルで実際に作ったテーブルとクエリのもの（`tools/snapshots/data-bq-dwh/console_data.py` → `RUNS.meta.console`）。ジョブ ID・作成日時・期間・ユーザーは再現です。
  - ダンプ（`dumps/mihon_core_20261101.sql`、63 MB）は先頭の 140 行だけを表示し、1 行が約 1 MB の INSERT は 400 文字で切っています。
  - ターミナルの名前と作業フォルダーのパス（実際の作業フォルダーを `C:\dev\mihon-dwh` と表示）。`Select-String … | % Line` の出力は、その時点の `out\orders.csv` の該当の行そのものです。
  - 5 章の `Remove-Item -Recurse data, out` は、取り込みでは同じことをスクリプトで行いました。時間のかかるコマンド（ダンプの読み込み：約 30 秒）の待ち時間は短くしています（出力は実行時のまま）。

## ぼかし（編集でかけたもの）

ありません。データに人の名前・連絡先はありません（会員は番号だけ）。アドレスバーはコンソールの URL（`console.cloud.google.com/bigquery?project=mihon-dwh-dev`：架空のプロジェクト）だけです。

## データについて

- 店舗 13（実店舗 12・オンラインストア）・商品 169・受注 406,337 件・明細 865,403 件・日次締め 9,490 件（2024-11-01〜2026-10-31）は、`tools/snapshots/data-bq-dwh/make_dump.py` で決まった乱数の種から作った架空のデータです。ダンプは mysqldump 8.0 の形式（ヘッダー・`CREATE TABLE`・`LOCK TABLES`・1 行約 1 MB の `INSERT`）。
- 受注の時刻は日本時間（実店舗は 10〜21 時、オンラインストアは夜に多い）。オンラインストアの直近 3 日の未発送の受注は `shipped_at` がゼロ日付のまま（古いテーブルの定義 `NOT NULL DEFAULT '0000-00-00 00:00:00'`）。日次締めは日本時間の日付で数えたキャンセルを除く売上です。

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/data-bq-dwh/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件と層の設計 | VS Code | README（手順・ローカルの検証）→ 設計（目的・3 層・時刻と日付・パーティション分割とクラスタリング・確認）→ データセット → raw のテーブル | |
| 2 基幹のダンプを取り込む | VS Code | ダンプ（DATETIME は日本時間・ゼロ日付）→ ダンプの読み方 → ローダー → 値の変換（`to_bq()`）を入力 → データセットと raw → 読み込み → stg → 締めとの突き合わせ | **ゼロ日付**：`year 0 is out of range` → NULL。**時刻の帯**：9,487 件が締めと合わない → 1 件の受注を見ると 23:53（日本時間）が 11/1 に → 日本時間として読む → 3 件合格 |
| 3 集計テーブル | VS Code・Chrome | stg のパーティション → 日次売上（`PARTITION BY sales_date`・`CLUSTER BY store_code, product_code`・`require_partition_filter`）を入力 → 作成 → コンソールでテーブルの詳細（730 パーティション・フィルタ必須・クラスタリング）とプレビュー | |
| 4 レポートのクエリと費用 | VS Code・Chrome | 月次の店舗別売上のクエリ → 実行 | **絞り込めない**：`FORMAT_DATE()` で包んでエラー（コンソールの検証でも）→ 日付の範囲 → dry run（31/730・514 KB）→ コンソールで実行・ジョブ情報 → stg.orders で比べる（730/730 の 8.06 MB と 31/730 の 329 KB） |
| 5 動作確認 | VS Code・Chrome | 最初から作り直す → テスト 5 件合格 → テーブルの一覧 → コンソールのエクスプローラと stg.orders の詳細 | |

チャプター：0:00 オープニング／0:05 要件と層の設計／0:54 基幹のダンプを取り込む／3:30 集計テーブル（パーティション・クラスタリング）／4:49 レポートのクエリと費用／6:33 動作確認

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
