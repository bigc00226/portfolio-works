# 制作プロセス デモ — 自主開発（データ基盤の権限と個人情報の管理）最小権限のサービスアカウントと個人情報の列の制限（IAM・Secret Manager・ポリシータグ）

> 一覧ページ（`/`）と再生ページ（`/watch/data-access-pii`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/data-access-pii/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 34 秒です。画面の時刻は 2026/11/07 7:00 から 8:04 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、架空の生活雑貨チェーン「みほん生活館」のデータ基盤の **権限と個人情報の設定** を再生します。権限（誰に・どこで・どのロールを）・ポリシータグ・分析用のテーブルの SQL をリポジトリで管理し、それを確かめるツールとテストで 3 つのミスを見つけて直します。
会社・会員・メルマガの配信リストは **すべて架空** です（「みほん生活館」という名前は Web で検索して、同じ名前の実在の会社・店がないことを確かめました）。

**要件と権限の設計 → 最小権限のサービスアカウント → 秘密の値は Secret Manager に → 個人情報の列と分析用の鍵 → 動作確認**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/data-access-pii/project/`（完成形）と、動画の途中の状態（3 つのミスが残っている最初の版から順に直す）を作る `stages.js`。VS Code に出るファイルと入力するコード・YAML・SQL は、ここから `build-files.js` で作った `js/files.js` です（入力し終えると、実際に動かしたその段階のファイルと同じになります。再生中に照合しています）。
  - **ターミナルの出力**：`python tools/iam_sim.py …`（権限のシミュレーター）・`python tools/check_access.py`（決まりの確認）・`git commit`（pre-commit のフックで detect-secrets が動く）・`git status`・`python devtools/make_seed.py`・`python build.py`・`bq_local.py query`・`pytest …`・`python tools/apply_iam.py` の出力は、各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/data-access-pii/capture.js`。色も実際の出力のまま）。git のリポジトリはこの PC の中だけのもので（リモートはありません）、作者は `dev <dev@example.invalid>` です。
  - **3 つのミスは本当に起きたもの** です（シミュレーター・決まりの確認・detect-secrets・テストで見つけ、直した後の結果も実際の実行結果）。
    1. **管理者ロール**：前に「データの編集（dataEditor）だけでは読み込みが Access Denied」になったときに、取り込みのサービスアカウントへ **BigQuery 管理者**（`roles/bigquery.admin`、プロジェクト全体）を付けたままで、データセットの削除も分析用の `share.members` の削除もできる（シミュレーターで「許可」、決まりの確認で NG）→ 原因はジョブの実行（`bigquery.jobs.create`）が dataEditor に含まれないこと → プロジェクトに **jobUser**、書き込むデータセット（raw_ec・raw_pos・ops）にだけ **dataEditor** → データセットの削除は「拒否」、確認も問題なし。
    2. **パスワード**：取り込みが読む基幹（MySQL）の読み取り用ユーザーのパスワードを `etl/config.py` に直接書いていて、**コミットの前に detect-secrets が止めた**（`etl\config.py:10`、Secret Keyword。git には入っていない）→ `etl/secrets.py` で Secret Manager から読む（ローカルでは git に入れない `.env` の `SECRET_MYSQL_ETL_PASSWORD`）→ そのシークレットだけを読める権限（secretAccessor）を取り込みのサービスアカウントに → detect-secrets を通ってコミット、`.env` は `.gitignore` で除外。
    3. **再識別**：分析用の `share.members` の会員の鍵を **メールアドレスの SHA-256** にしていて（メルマガの配信リストと突き合わせるため）、分析・マーケティングの人が持つ配信リスト **3,000 件のうち 2,400 件が `share.members` の行に結び付いた**（テストで発見。ハッシュは元に戻せなくても、同じアドレスを同じ方法でハッシュすれば一致する）→ `pii`（個人情報を扱う人とパイプラインだけ）に会員ごとの **乱数のトークン**（`GENERATE_UUID()`、新しい会員にだけ作り、作ったものは変えない）を作り、`share` はそれを鍵にする → テスト合格。
  - 作る途中で、detect-secrets が YAML の `at: "secret:mysql-etl-password"`（シークレットの **名前**）を値と見なすことがわかったため、その行には detect-secrets の決まった印（`# pragma: allowlist secret`）を付けています（動画の中でも説明しています）。
  - 使ったもの：Python 3.12.16（`movie-work/toolchains`）・DuckDB 2.0.1・sqlglot 30.40.0・numpy 2.5.5・PyYAML 6.0.4・python-dotenv 1.2.4・google-cloud-secret-manager 2.34.0・pytest 9.2.0・detect-secrets 1.5.0・pre-commit 4.7.0・Git。
- **Google Cloud について（ローカルの検証環境）**
  - この PC には Google Cloud のアカウントがないため、権限は **自作のシミュレーター**（`tools/iam_sim.py`）で確かめています：`iam/bindings.yaml`（誰に・どこで・どのロールを）と `iam/roles.json`（このリポジトリで使う事前定義ロールの権限。Google Cloud の公開ドキュメント「IAM のロールと権限」から、確認に使う権限だけを抜き出したもの）から、「この権限はどのロールで許可されるか」と、ポリシータグの列が読めるかを判定します。上位（プロジェクト・データセット）に付けたロールは下位（テーブル）にも効く扱いです。
  - `tools/apply_iam.py` は、`iam/bindings.yaml` から **適用するコマンドを書き出すだけ** です（`gcloud projects add-iam-policy-binding`、データセットは BigQuery の `GRANT … ON SCHEMA`、`gcloud secrets add-iam-policy-binding`）。実際のプロジェクトには適用していません。ポリシータグの読み取り権限はコメントで示しています。
  - Secret Manager は、ローカルでは `.env` の値を読み、本番では `google-cloud-secret-manager` で読む作りです（本番の経路は動かしていません）。BigQuery の SQL は自作の `tools/bq_local.py`（sqlglot で DuckDB に変換して実行）で確かめています。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。VS Code のターミナルは、本物（xterm.js）と同じく全角の文字を 2 文字分の幅で並べています。
  - **Google Cloud のコンソール**（IAM・Secret Manager のシークレットの権限・BigQuery Studio のスキーマとプレビュー）は再現です（`public/shared/gcp/`。コンソールはログインが必要で、公開されている情報だけで作っています）。ロゴとタブのアイコンは Google の公開しているファイル（`tools/favicons.js`）。**画面に出るプリンシパルとロールは、`iam/bindings.yaml` を適用したあとの状態**（画面を開くときに、VS Code で入力し終えた YAML から作ります）、**テーブルのスキーマ・ポリシータグ・行数・プレビュー** はリポジトリのスキーマとローカルで実際に作ったテーブルのもの（`tools/snapshots/_data/console_data.py` → `RUNS.meta.console`）。コンソールの利用者 `dev@example.invalid`（プロジェクトのオーナー）・作成日時・ロールの表示名は再現です。
  - `seed/` の CSV は先頭の 40 行だけを表示しています。ターミナルの名前と作業フォルダーのパス（実際の作業フォルダーを `C:\dev\mihon-platform` と表示）。ターミナルの `pytest` は、取り込みでは `python -m pytest` で実行しました（同じものです）。

## ぼかし（編集でかけたもの）

ありません。パスワードは `Mihon#etl2026`（コードに書いてしまった値）・`dev-only-password`（ローカルの `.env`）とも、この動画のために作った架空の値です。名前はカナだけで、よくある姓と名をランダムに組み合わせた架空のものです。電話番号は **実在しない形**（`070-0…`・`080-0…`・`090-0…`）で作り、メールアドレスは `example.invalid` です。アドレスバーはコンソールの URL（架空のプロジェクト `mihon-dwh-dev`）だけです。

## データについて

- `devtools/make_seed.py` が決まった乱数の種から、EC の会員 12,000 件（カナ氏名・メールアドレス・電話番号・生まれ年・都道府県・登録日時）と、メルマガの配信リスト 3,000 件（会員のアドレス 2,400 件と会員でない購読者 600 件。大文字・小文字の書き方がまちまち）を作ります。
- 分析用の `share.members` は、乱数のトークン・都道府県・年代（10 年ごと）・登録日だけを持ちます。

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/data-access-pii/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件と権限の設計 | VS Code | README → 設計（4 つの決まり・誰が何をするか）→ `iam/bindings.yaml` | |
| 2 最小権限のサービスアカウント | VS Code | シミュレーターで取り込みのジョブにできることを見る → 決まりの確認 | **管理者ロール**：データセットも share のテーブルも削除できる・確認で NG → dataEditor にジョブの実行が含まれない（設計・`roles.json`）→ jobUser と、書き込むデータセットにだけ dataEditor → 削除は拒否・問題なし |
| 3 秘密の値は Secret Manager に | VS Code | 基幹の接続設定 → pre-commit の設定 → コミット | **パスワード**：detect-secrets がコミットを止める → `etl/secrets.py` を入力 → 接続設定を書き換え → `.env.example`・`.env` → シークレットだけの secretAccessor → `.env` から読めた → コミット（Passed）→ `.env` は無視 |
| 4 個人情報の列と分析用の鍵 | VS Code | ポリシータグ（スキーマ・分類）→ 架空のデータ → 作成 → analysts はタグの列を読めない・pii-readers は読める → share の SQL と中身 → テスト | **再識別**：配信リストの 2,400 件が email_hash で結び付く → `sql/pii/member_tokens.sql` を入力 → share の鍵をトークンに・作る順番 → 合格 → トークンの鍵 |
| 5 動作確認 | VS Code・Chrome | テスト 3 件合格 → 決まりの確認 → 適用するコマンド → コミット → コンソールで IAM（取り込みはジョブユーザーだけ）・シークレットの権限・`raw_ec.members` のポリシータグ・`share.members` のプレビュー | |

チャプター：0:00 オープニング／0:05 要件と権限の設計／0:38 最小権限のサービスアカウント／1:50 秘密の値は Secret Manager に／4:06 個人情報の列と分析用の鍵／6:27 動作確認

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
