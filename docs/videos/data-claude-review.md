# 制作プロセス デモ — 自主開発（AI と書く SQL のルールとレビューの仕組み）Claude Code で BigQuery の SQL を書くルールとレビュー（MCP サーバー・CLAUDE.md・実行前のフック）

> 一覧ページ（`/`）と再生ページ（`/watch/data-claude-review`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/data-claude-review/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 16 秒です。画面の時刻は 2026/11/08 10:45 から 11:42 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、架空の生活雑貨チェーン「みほん生活館」の分析用 SQL を **Claude Code と一緒に書くリポジトリ** に、AI が書いた SQL を確かめる仕組みを作ります。仕組みは 5 つです。

- `CLAUDE.md`：Claude Code が読むルール
- BigQuery を調べる自作の **MCP サーバー**
- `.claude/settings.json`：許可と禁止
- `run_query` の前に動く **フック**
- **レビューのスクリプト**

テストとレビューで 3 つのミスを見つけて直し、最後は人が差分を読んでコミットします。
会社・店舗・注文は **すべて架空** です（「みほん生活館」という名前は Web で検索して、同じ名前の実在の会社・店がないことを確かめました）。

**ルールと仕組み → MCP サーバーは読み取り専用に → Claude Code が書いた SQL をレビュー → 実行前のフックを dry run で → 粒度のルールと書き直し**

## 最初に確認していただきたいこと（本物と再現）

- **Claude Code は動かしていません。** Claude Code の画面と返答（「テーブルを確かめます」などの文、ツールを呼ぶ順番、`/mcp` の表示）は、この動画のために書いた **再現** です。動かすと利用者のアカウントを使うことになるためです。
  - Claude Code が書いた SQL として出る 2 つの版（`sql/mart/store_sales_monthly.sql` の最初の版と直した版）も、この動画のために用意したものです。実際に Claude Code に書かせたものではありません。
  - 一方で、Claude Code の画面に出る **ツールの結果は実際の出力** です。対象は次のとおりです。
    - MCP サーバーの `list_tables`・`describe_table`・`run_query`
    - フックが止めたときの理由
    - レビューのスクリプトの結果
  - 2 つの版の SQL は、どちらも実際にレビューとテストにかけています。
- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/data-claude-review/project/` が完成形です。動画の途中の状態は `stages.js` が作ります。順番は「動画の前のコミット（MCP サーバーのテストはまだない）→ 2 つのミスが残っている最初の版 → 順に直す」です。
    - VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です。
    - 入力し終えると、実際に動かしたその段階のファイルと同じになります（再生中に照合しています）。
  - **ターミナルの出力**：各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/data-claude-review/capture.js`。色も実際の出力のまま）。実行したのは次のコマンドです。
    - `python devtools/make_seed.py`・`python build.py`
    - `python devtools/mcp_call.py …`
    - `pytest …`
    - `python tools/review_sql.py …`
    - `git status`・`git commit`
  - **MCP サーバー**（`mcp_server/bq_server.py`）は公式の MCP Python SDK で作っています。
    - `devtools/mcp_call.py` とテストは、Claude Code と同じく **stdio でサーバーを起動して** ツールを呼びます。
    - `.mcp.json` は Claude Code のプロジェクト用の MCP 設定の形式です。
  - **フック**（`.claude/hooks/sql_guard.py`）には、Claude Code の PreToolUse フックと同じ JSON を標準入力で渡して実行しました（`tool_name`・`tool_input.sql`）。
    - 止めるときの終了コード 2 と、標準エラーに書いた理由は実際の出力です。
    - `.claude/settings.json` の書き方（`permissions` の `allow`・`deny`、`hooks` の `PreToolUse` と `matcher`）は Claude Code の公開ドキュメントに沿っています。
  - **レビュー**（`tools/review_sql.py`）が確かめるのは次の 4 つです。
    - 書式：sqlfluff の AM04・RF02・CP01
    - 読み取り量とパーティション：dry run
    - 粒度：`-- grain:` の列で 1 行ずつになっているか
    - 元のテーブルとの突き合わせ：`-- check:` の合計
  - git のリポジトリはこの PC の中だけのものです（リモートはありません）。作者は `dev <dev@example.invalid>` です。
  - **3 つのミスは、本当に起きた結果** です（テストとレビューで見つけ、直した後の結果も実際の実行結果）。
    1. **書き込める MCP サーバー**
       - ミス：`run_query` が受け取った SQL をそのまま実行し、データベースも書き込める形で開いていた。テストが検証環境のコピーに `DELETE`・`INSERT` を送ると、店舗のテーブルが 0 行・13 行になった（2 件失敗）。
       - 修正：sqlglot で解析して **SELECT 文 1 つだけ** を受け付け、DuckDB も **読み取り専用** で開いた（二重に止める）。
       - 結果：3 件合格。
    2. **文字だけを見るフック**
       - ミス：最初のフックは、SQL に「WHERE」と「order_date」の文字があれば通していた。そのため、Claude Code の版が月の絞り込みを `FORMAT_DATE('%Y-%m', o.order_date)` で包み、注文と明細の **4 年分（1,461/1,461 パーティション、72.10 MB）を全部読む** クエリが、フックを通ってしまった。これはレビューで見つかった。
       - 修正：テストにこの形を足すと失敗した（終了コード 0）。そこでフックも、レビューと同じ dry run（`tools/sql_rules.py`）で確かめるようにした。
       - 結果：3 件合格。そのあと、Claude Code が同じ形で試そうとしたクエリを、フックが終了コード 2 で止めた。
    3. **二重計上**（Claude Code の版のミス）
       - ミス：注文と明細を結合してから、注文の `total` を合計していた。レビューの突き合わせでは、`SUM(sales)` が 736,299,296、元の注文からは 195,954,706（**3.76 倍**）。書式は OK、行数も 36 行で、見た目ではわからない。
       - 修正：`CLAUDE.md` にルール 4（金額はその金額を持つテーブルの粒度で合計する。粒度の違うテーブルと結合するときは、先に集計してから結合する）を足した。Claude Code の版は、明細を CTE で先に注文ごとに集計してから結合するように書き直した。
       - 結果：結合で行が増えていたこと（注文 40,376 件が 117,056 行に）は実際の `run_query` の出力です。直した版はレビューがすべて OK（5.45 MB、売上の合計が一致）で、テストは 7 件合格。
  - 使ったもの：Python 3.12.16（`movie-work/toolchains`）・mcp 2.3.0（公式の MCP Python SDK）・DuckDB 2.0.1・sqlglot 30.40.0・sqlfluff 4.6.0・numpy 2.5.5・pytest 9.2.0・Git。
- **BigQuery について（ローカルの検証環境）**
  - この PC には Google Cloud のアカウントがないため、BigQuery の SQL は自作の `tools/bq_local.py` で実行しています（sqlglot で DuckDB の SQL に変換して実行）。
  - dry run の読み取り量は、BigQuery の公開ドキュメントにある列の型ごとの論理サイズと、絞り込みで残るパーティションから計算した見積もりです（BigQuery 本体の数字ではありません）。
  - MCP サーバーも、この検証環境を読みます。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。VS Code のターミナルは、本物（xterm.js）と同じく全角の文字を 2 文字分の幅で並べています。
  - **Claude Code の画面**：上に書いたとおり再現です。
    - 起動時の MCP サーバーの確認・`/mcp`・ツール呼び出しの表示・Esc で止めたときの表示・ファイルの書き込みと差分の表示を含みます。
    - 色と記号は Claude Code の画面に似せています。
    - 出力が長いツールの結果は、Claude Code と同じように先頭の数行だけを出しています。
  - **BigQuery のコンソール**（BigQuery Studio のテーブルのプレビュー）：再現です（`public/shared/gcp/`。コンソールはログインが必要で、公開されている情報だけで作っています）。
    - ロゴとタブのアイコンは Google の公開しているファイルです（`tools/favicons.js`）。
    - **テーブルのスキーマ・行数・プレビュー** は、ローカルで実際に作ったテーブルのものです（`tools/snapshots/_data/console_data.py` → `RUNS.meta.console`）。
    - コンソールの利用者・作成日時は再現です。
  - `seed/` の CSV は先頭の 40 行だけを表示しています。
  - ターミナルの名前と作業フォルダーのパスは変えています（実際の作業フォルダーを `C:\dev\mihon-analytics` と表示）。
  - ターミナルの `pytest` は、取り込みでは `python -m pytest` で実行しました（同じものです）。

## ぼかし（編集でかけたもの）

ありません。店舗名は首都圏の地名に「店」を付けた架空のものです。アドレスバーはコンソールの URL（架空のプロジェクト `mihon-dwh-dev`）だけです。

## データについて

- `devtools/make_seed.py` は、決まった乱数の種から次のデータを作ります。
  - 12 店舗
  - 2022-11-01 から 2026-10-31 までの注文 638,879 件と明細 1,853,732 行
- 注文と明細は `order_date` で日ごとにパーティション分割しています（1,461 日分）。

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/data-claude-review/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 ルールと仕組み | VS Code | README → レビューの流れ → `CLAUDE.md`（データ・SQL の書き方・書いたあと）→ `.mcp.json` → `settings.json`（許可・禁止・フック） | |
| 2 MCP サーバーは読み取り専用に | VS Code | 架空のデータ → 検証環境 → MCP サーバーを stdio で呼ぶ → `run_query` → テストを入力（コピーに対して SELECT と書き込む文） | **書き込める**：DELETE・INSERT が通る（2 件失敗）→ SELECT 文 1 つだけ・読み取り専用で開く → 3 件合格 |
| 3 Claude Code が書いた SQL をレビュー | VS Code（Claude Code は再現） | Claude Code を起動 → MCP サーバーを許可・`/mcp` → mart を頼む → ルールを読み、MCP で調べて試し、ファイルを書き、レビューを実行（NG）→ Esc で止める → SQL を読む → 手元でレビュー | **全期間を読む**（1,461 パーティション）・**二重計上**（3.76 倍）を見つける |
| 4 実行前のフックを dry run で | VS Code | フックが文字だけを見ていた → テストに FORMAT_DATE の形を足す → 失敗 → フックを dry run に → 合格 | **フック**：FORMAT_DATE を通していた → `tools/sql_rules.py` と同じ判定に |
| 5 粒度のルールと書き直し | VS Code（Claude Code は再現）・Chrome | `CLAUDE.md` にルール 4 → Claude Code に直してもらう → フックがクエリを止める → 結合で行が増えるのを確かめる → 書き直し（差分）→ レビュー OK → 人が差分を読む → テスト 7 件合格 → `git status`・コミット → コンソールで mart のプレビュー | **二重計上**：明細を先に集計 → 売上が元の注文と一致・5.45 MB |

チャプター：0:00 オープニング／0:05 ルールと仕組み（CLAUDE.md・MCP・フック）／0:53 MCP サーバーは読み取り専用に／3:23 Claude Code が書いた SQL をレビュー／4:35 実行前のフックを dry run で／5:33 粒度のルールと書き直し

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
