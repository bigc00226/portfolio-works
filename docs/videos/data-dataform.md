# 制作プロセス デモ — 自主開発（SQL の変換処理の管理と CI）Dataform で SQL の変換を管理（アサーション・増分テーブル・GitHub Actions の CI）

> 一覧ページ（`/`）と再生ページ（`/watch/data-dataform`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/data-dataform/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 11 秒です。画面の時刻は 2026/11/14 19:55 から 21:06 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、架空の生活雑貨チェーン「みほん生活館」の EC の注文から、日別の売上（KPI）を作る SQL の変換処理を **Dataform** で管理します。作るものは次のとおりです。

- **declaration**（`definitions/sources/ec_orders.sqlx`）：ETL が毎晩 2 時に読み込む `raw.ec_orders`（前日に作成・更新された注文を追記）
- **ビュー**（`staging.stg_orders`）：1 注文 1 行に。アサーションは注文番号の重複・必須の列・状態の値と金額の範囲
- **増分のテーブル**（`marts.fct_orders`）：2 回目からは、前回より後に更新された注文だけを取り込む（`order_date` で分割・`status` でクラスタ化）
- **KPI のテーブル**（`marts.kpi_daily_sales`）：日別の件数・売上・客単価・キャンセル数・キャンセル率。ダッシュボードが読む
- **CI**（`.github/workflows/dataform.yml`）：PR ごとに GitHub Actions でコンパイルし、空の raw に対して全部を作って SQL の誤りを見つける

実行結果・アサーション・CI で 3 つのミスを見つけて直します。
会社・注文・会員は **すべて架空** です（「みほん生活館」という名前は Web で検索して、同じ名前の実在の会社・店がないことを確かめました）。

**設計（raw → staging → marts）→ アサーションと依存関係 → 増分テーブル（uniqueKey）→ GitHub Actions で CI → BigQuery で確かめる**

## 最初に確認していただきたいこと（本物と再現）

- **BigQuery と Dataform のサービス（Google Cloud）では動かしていません。** Google Cloud のアカウントが必要なためです。
  - **コンパイルは本物の Dataform CLI** です（`@dataform/cli` 3.2.1 の `dataform compile`。`workflow_settings.yaml` の `dataformCoreVersion: 3.2.1` で、`@dataform/core` 3.2.1 を使う）。画面の `dataform compile` の出力は、そのまま実際の出力です。
  - **実行** は `dataform run`（BigQuery に接続する）ではなく、自作の `tools/df_local.py` です。
    - 実行する SQL は、**Dataform CLI 自身の作り方** で作っています（`tools/df_plan.js` が、CLI の中の実行用の SQL を作る部分 Builder をそのまま呼ぶ）。たとえば増分のテーブルは、`uniqueKey` がなければ `insert into …`、あれば `merge … DATAFORM_DEST using (…) DATAFORM_SOURCE on DATAFORM_DEST.order_id = DATAFORM_SOURCE.order_id …` になります（動画の中で表示）。アサーションは「違反する行を返すビュー」と `select sum(1) as row_count` です。
    - その SQL を、依存関係の順に **自作の bq_local**（DuckDB の上で BigQuery の SQL を sqlglot で変換して動かす）で実行します。アサーションが 1 行でも返したら失敗、失敗したアクションに依存するアクションは実行しない（Dataform と同じ）。
    - 出力の形（「✓ ビュー」「違反 6,421 行」「スキップ（… が失敗）」など）は df_local の自作のもので、Dataform CLI の出力ではありません。
    - bq_local は、知らない列を使ったときのエラーを BigQuery と同じ文面（`Unrecognized name: amount`）で返します。
- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/data-dataform/project/` が完成形です。動画の途中の状態は `stages.js` が作ります（3 つのミスが残っている最初の版 → 順に直す）。
    - VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です。
    - 入力し終えると、実際に動かしたその段階のファイルと同じになります（再生中に照合しています）。
  - **ターミナルの出力**：各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/data-dataform/capture.js`。色も実際の出力のまま）。実行したのは次のコマンドです。
    - `python devtools/make_raw.py`（開発用の raw。`--add-night` で次の夜の分を足す）
    - `dataform compile`
    - `python tools/df_local.py run`（`--full-refresh`・`--empty`）・`python tools/df_local.py plan <アクション>`
    - `python tools/bq_local.py query sql/check/kpi_vs_raw.sql`
    - `git switch -c …`・`git commit -am …`（作業フォルダーの git。作者は `dev@example.invalid`、時刻は画面の時刻に合わせています）
  - **3 つのミスは、本当に起きた結果** です（直した後の結果も実際の実行結果）。
    1. **注文の重複と、止まらない KPI**
       - ミス：`raw.ec_orders` には、同じ注文が更新されるたびに届く（受注の夜と、出荷済み・キャンセルの夜）のに、`stg_orders` を 1 注文 1 行として書いていた。最初の実行で、注文番号の重複のアサーションが **6,421 件** で失敗。それでも Dataform は、アサーションの失敗では後のアクションを止めないので、`kpi_daily_sales` は作られた。KPI の 11/10 は **223 + 6 件** なのに、raw の注文は 138 件（2 回数えていた）。
       - 修正：`fct_orders` と `kpi_daily_sales` に `dependOnDependencyAssertions: true`（読むテーブルのアサーションを待つ）。実行すると、失敗したところで止まり、KPI はスキップされた。`stg_orders` は `qualify row_number() over (partition by order_id order by updated_at desc, _loaded_at desc) = 1` で、いちばん新しい行だけを使う。`fct_orders` は増分なので重複した行が残っており、`--full-refresh` で作り直した。
       - 結果：アサーションはすべて OK。11/10 は 132 + 6 = 138 件で、raw の注文の数と一致。
    2. **増分のテーブルの重複**
       - ミス：`fct_orders` は増分（前回より後に更新された注文だけを足す）なのに `uniqueKey` がなかった。次の夜（11/13 の 2 時）の分を足して実行すると、`insert into` で 275 行が足され、出荷済みになった注文が 2 行になった（`fct_orders` の重複のアサーションが **139 件** で失敗。1 の修正で KPI は止まった）。
       - 修正：`uniqueKey: ["order_id"]`。実行する SQL が `merge` になった（注文番号が同じなら update、なければ insert）。重複した行を消すために `--full-refresh` で作り直した。
       - 結果：その次の夜（11/14）の分を足して実行すると `MERGE 292 行 → 7,012 行`。アサーションはすべて OK。
    3. **CI はコンパイルだけ**
       - ミス：経理から「売上は送料を除いた商品の金額に」と頼まれ、`stg_orders` と `fct_orders` の `amount` を `item_amount`（`amount - shipping_fee`）に変えた。`dataform compile` は通り、PR の CI（コンパイルだけ）も緑。ところが実行すると、`kpi_daily_sales` が `Unrecognized name: amount` で失敗した。コンパイルは ref と設定しか確かめず、SQL の列の誤りは実行するまでわからない。
       - 修正：CI に「空の raw に対して全部を作る」ステップ（`python tools/df_local.py run --empty`）を足した。ローカルでも CI でも同じエラーで止まる（赤）。KPI も `item_amount` で集計するように直した。
       - 結果：空のテーブルでの実行もローカルの実行も成功 8、CI は緑。
  - 使ったもの：Dataform CLI 3.2.1（`@dataform/core` 3.2.1）、Node.js 22.23.3、Python 3.12.16（uv で作った仮想環境）、duckdb 2.0.1、sqlglot 30.40.0、tzdata 2026.1、git。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。VS Code の `.sqlx` の色分けは SQL と同じにしています（Dataform の拡張機能を入れたときの見た目に近づけたもの）。
  - **GitHub Actions の画面は再現** です（`public/shared/gh/`。GitHub には push していません）。
    - タブのアイコンは GitHub の公開しているファイル、アイコンの形は Primer Octicons（MIT）です。
    - 「コンパイル」と「空のテーブルで実行」のステップのログは、**同じコマンドを同じ段階のコードでローカルで実行した出力** です（`ci12`・`ci13`・`ci13e`・`ci14`・`ci14e`）。所要時間もその実行時間です。
    - それ以外のステップ（`Set up job`・`actions/checkout`・`actions/setup-node`・`npm install -g`・`actions/setup-python`・`pip install` など）は実行しておらず、所要時間は架空です。
    - リポジトリ（`mihon-demo-org/mihon-dataform`。GitHub に同じ名前のアカウントがないことを確かめました）・PR #8・実行番号 #15〜#17・URL の ID は架空です。コミットの短いハッシュは、作業フォルダーの git の実際の値です。
  - **BigQuery のコンソール** は再現です（`public/shared/gcp/`）。テーブル・スキーマ・プレビュー・クエリの結果は、ローカルで実際に作ったものです（`tools/snapshots/_data/console_data.py` → `RUNS.meta.console`）。処理したバイト数は、bq_local が、使う列の実際の値から BigQuery のデータサイズの決まりで計算した値です。
  - 本番の運用（Dataform のワークフロー構成で毎晩 3 時・Slack への通知）は README に書いた設計で、動画の中では動かしていません。
  - ターミナルの名前と作業フォルダーのパスは変えています（実際の作業フォルダーを `C:\dev\mihon-dataform` と表示）。

## ぼかし（編集でかけたもの）

ありません。会員番号・注文番号は架空、メールアドレスは `example.invalid` です。

## データについて

- `devtools/make_raw.py` は、決まった乱数の種（20261114）から開発用の `raw.ec_orders` を作ります。
  - 注文 2026/10/01〜11/13（平日 130〜170 件・週末は 40 件多い）。6% がキャンセル、それ以外は 1〜2 日後に出荷済み
  - ETL と同じく、毎晩 2 時に「前日に作成・更新された注文の、その日の終わりの状態」を 1 行ずつ追記（最初は 10/02〜11/12 の夜の分 13,150 行・注文 6,729 件。`--add-night` で 11/13・11/14 の夜の分）
  - 金額は送料を含む（5,000 円未満は送料 550 円）

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/data-dataform/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 設計 | VS Code | README（raw → staging → marts）→ `workflow_settings.yaml` → `includes` → declaration → `stg_orders`（アサーション）→ `fct_orders`（増分）→ `kpi_daily_sales` の SELECT を入力 → df_local → 開発用の raw → `dataform compile`（アクション 8） | |
| 2 アサーションと依存関係 | VS Code | 実行 → 重複のアサーションが失敗（6,421 件）なのに KPI は作られた → アサーションの SQL → KPI と raw の注文の数（223 + 6 ≠ 138）→ `dependOnDependencyAssertions` → KPI はスキップ → `qualify` → `--full-refresh` → すべて OK（132 + 6 = 138） | **注文の重複**：更新のたびに届く行 → 最新の行だけ・アサーションを待つ |
| 3 増分テーブル | VS Code | 次の夜の分 → `INSERT 275 行` で重複（139 件）・KPI は止まった → 実行する SQL（`insert into`）→ `uniqueKey` → `merge` → 作り直し → その次の夜の分は `MERGE 292 行` | **uniqueKey なし** → MERGE |
| 4 GitHub Actions で CI | VS Code・Chrome（GitHub は再現） | 送料を除く（`item_amount`）→ コンパイル OK → PR の CI #15 は緑 → ローカルの実行で `Unrecognized name: amount` → CI に空のテーブルでの実行を足す → #16 は赤 → KPI を直す → #17 は緑 | **CI がコンパイルだけ** → 空の raw に対して全部を作る |
| 5 BigQuery で確かめる | Chrome（画面は再現） | データセット（staging・marts・dataform_assertions）→ `fct_orders`（分割・クラスタ・プレビュー）→ `kpi_daily_sales` → 直近 14 日の売上 | |

チャプター：0:00 オープニング／0:05 設計（raw → staging → marts）／1:33 アサーションと依存関係／2:54 増分テーブル（uniqueKey）／3:48 GitHub Actions で CI／6:24 BigQuery で確かめる

## Dataform の動きの確かめ方

- アサーションと依存関係：`dataform compile --json` の出力で、`dependOnDependencyAssertions: true` のアクションだけ、読むテーブルのアサーションが `dependencyTargets` に入ることを確かめました（入っていなければ、アサーションが失敗しても実行される）。
- 増分のテーブル：Dataform CLI 3.2.1 の Builder が作る SQL で、`uniqueKey` がなければ `insert into`、あれば `merge` になることを確かめました（動画の `plan` の出力）。
- Dataform CLI（`@dataform/cli`、Apache-2.0）：https://github.com/dataform-co/dataform 、Google Cloud の Dataform のドキュメント：https://cloud.google.com/dataform/docs

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
