# 制作プロセス デモ — 自主開発（EC・後払い決済の事業者向け）後払い審査モデルの運用基盤の開発（MLflow・ドリフト監視・段階的な切り替え）

> 一覧ページ（`/`）と再生ページ（`/watch/ai-credit-mlops`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/ai-credit-mlops/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 8 分 25 秒です。画面の時刻は 2026/11/15 16:40 から 19:04 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、EC の後払い決済の審査モデルを安全に入れ替えるための運用基盤（MLOps：Python・MLflow・FastAPI・scikit-learn）の **核心部分** を再生します。
申込者・加盟店・申込と支払いの結果はすべて **架空・合成** です（実在の事業者・決済サービス・人物とは関係ありません）。

**企画とデータ → 学習と MLflow → 推論 API → challenger とシャドー → カナリア → ドリフトの監視 → 再学習とテスト**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/ai-credit-mlops/project/`（完成形）と、動画の途中の状態（ミスが残っている状態から順に直す）を作る `stages.js`。
    VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です（最初にある `TODO` の行は、学習のパイプラインの MLflow に記録する部分を書く前の状態。入力し終えると実際に動かしたコードと同じになり、再生中に照合しています）。
  - **ターミナルの出力**：`python scripts/make_data.py`・`mlflow server …`・`python -m credit.train`（3 回）・`pytest`（7 回）・`uvicorn app.main:app`（2 回）・`python scripts/replay.py`（2 回）・`python -m credit.monitor`（2 回、2 回目は中で再学習）は、各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/ai-credit-mlops/capture.js`）。AUC・KS・承認率・スコアの差・PSI・テストの失敗のメッセージは、すべてその実行の値です。
  - **MLflow の画面**：MLflow 3.18 の記録サーバー（SQLite と成果物のフォルダー）に実際に記録したものを、MLflow 自身の画面（ヘッドレス Chrome）で開いた DOM と CSS です（`js/app-snapshot.js`）。画面ごとに、その時点のデータベースの写し（SQLite のバックアップ API でとったもの）を MLflow で開いています（version 1 の登録後・version 2 の登録後・version 3 の登録後の 3 時点）。
    MLflow 3.18 は最初に GenAI 向けの表示と Assistant のパネルを開くので、MLflow の画面のスイッチで「Model training」に切り替え、パネルを閉じてから取り込んでいます。
  - **運用の画面**：FastAPI（uvicorn）で実際に動かした `/` の画面の DOM と CSS です（シャドーの後・カナリアの後・再学習のトリガーの後の 3 回）。グラフはアプリがサーバーで作った SVG です。
  - **1 つのエラーと 3 つのミスは本当に起きたもの** です（実行とテストで見つけ、直した後も実際の実行結果）。
    0. **MLflow のエラー**：最初の学習（HistGradientBoosting）で、MLflow 3.18 が sklearn のモデルを skops の形式で保存しようとして **`MlflowException: The saved sklearn model references untrusted types`**（`functools.partial`・`TreePredictor`・`check_array`）。
       自分で学習したモデルなので、エラーが挙げた 3 つの型だけを `skops_trusted_types` に渡す → 登録できた（version 1、別名 champion）。エラーで止まった run も MLflow に Failed として残っています（Runs の画面）。
    1. **学習と推論の食い違い（training/serving skew）**：学習データ（データ基盤の書き出し）の年収は「万円」、チェックアウトから API に届く申込は「円」。最初の API は年収を円のままモデルに入れていました。
       「同じ申込なら API のスコアは学習時と同じ」テスト（テストの期間の 200 件）が **スコアの差 最大 0.375（承認率 学習時 90.5% ／ API 99.5%）** で失敗 → API の入口で `/ 10_000` → 差 0 で合格。
    2. **カナリアで同じ人の結果が変わる**：最初の振り分けは申込ごとの `random.random() < 0.1`。「同じ申込者は何度申し込んでも同じモデル」テストで、**同じ申込者 C-209091 の 30 回のうち 24 回は champion（PD 0.103）・6 回は challenger（PD 0.095）**（この人はどちらでも承認でしたが、スコアが申し込むたびに変わる）
       → 申込者 ID と固定の塩（salt）の SHA-256 から 0〜99 の番号を決め、10 未満を challenger に → 合格。11/8〜11/14 の申込 694 件では challenger が 74 件（10.7%）、2 回以上申し込んだ 25 人でモデルが変わった人は 0 人。
    3. **ドリフトが見えない PSI**：最初の PSI は、基準（学習データ）と本番のそれぞれで分位点からビンを作り直していたため、どちらも各ビン約 10% になり、監視は年齢 0.007・ほかは 0.000 で「すべて安定」。
       「年収が 3 割下がったら PSI 0.25 以上」テストが **PSI 0.000** で失敗 → ビンの境目は学習データで決めて固定し、本番は同じ境目で数える（両端のビンは基準の範囲の外まで）→ 合格。
       監視をやり直すと **年齢 0.592・年収 0.163・注文金額 0.034・スコア 0.423** → 年齢が 0.25 以上で **再学習のトリガー**：champion と同じ HistGradientBoosting を、結果が確定した 2026-10-01 より前のデータで学習（学習 2025-10〜2026-07 の 15,227 件・テスト 8〜9 月の 3,075 件）→ version 3（AUC 0.766・KS 0.427）を登録。別名は付けません（シャドーで確かめてから人が付ける方針）。
  - **モデルと指標（テスト：2026-06〜07 の 3,103 件、未払い 6.0%）**：version 1 は HistGradientBoosting（AUC 0.734・KS 0.363）、version 2 はロジスティック回帰（AUC 0.752・KS 0.377）。
    champion（最初に作ったモデル）より challenger の方が AUC が高いという結果になり、動画もそのまま出しています。PD < 0.12 での承認率はどちらも 90.2%（3,103 件のうち 2,799 件と 2,800 件、承認した中の未払いはどちらも 117 件 = 4.18%）で、ほぼ同じになったのは偶然です（モデルを別に学習し直して数え、確かめました）。
    シャドーで challenger の判定が champion と同じだった割合は 91.6%（11/1〜11/7 の 715 件）／ 91.1%（11/1〜11/14 の 1,409 件）。
  - **開発中に見つけて、録画の前に直したもの**：運用の画面で、どのバージョンも「別名なし」と出た（MLflow 3.18 の `search_model_versions` の結果には別名が入っていない）→ 別名は `get_registered_model(...).aliases` から取るように直しました。動画にはこの修正の後のコードと画面だけが出ます。
    また、最初の取り込みでは MLflow の Runs の表が描画される前の状態を取り込んでいたので、表が出るのを待ってから取り込むように取り込みのツールを直しました。
  - 使ったもの：Python 3.12.16（`movie-work/toolchains` の uv 0.13.10 で作った仮想環境 `.venv`）・MLflow 3.18.0（skops 0.16.0・pyarrow 26.0.1 などを含む）・scikit-learn 1.9.1・pandas 3.1.1・NumPy 2.5.5・FastAPI 0.165.0・Starlette 1.10.0・uvicorn 0.54.0・Jinja2 3.1.6・httpx 0.29.0・pydantic 2.14.4・pytest 9.2.0。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。
  - 作業フォルダーのパス（実際の作業フォルダーを `C:\dev\credit-mlops` と表示。出力の中のパスと、MLflow の run の Source も同じに置き換え）。MLflow の「Created by」は、取り込みのときに OS のユーザー名を `dev` にしたものです（`LOGNAME=dev`。git の作者を dev にしているのと同じ）。ターミナルのプロンプトの `(.venv)` と、ステータスバーのインタープリターは再現です。
  - **時刻**：MLflow のログの日時と、MLflow のデータベースの日時（run の作成・終了・指標・登録・バージョン）は、動画の時計に置き換えました（`tools/snapshots/ai-credit-mlops/mlflow_db.py`。かかった時間はそのまま）。MLflow の画面の「… minutes ago」が合うように、取り込みに使ったヘッドレス Chrome の時計も、その画面を見る時刻にしています。実際の取り込みは 2026/11/28 です。
  - **色と表示**：取り込みはターミナルではないため、pytest は `PY_COLORS=1`、uvicorn は `use_colors` で色を付けて記録しています。MLflow 3.18 は import のたびに AI エージェント向けの案内（INFO）を 1 行出すので、`MLFLOW_DISABLE_AGENT_HINT=1` で止めています（画面のコマンドにはこれらを出していません）。
  - **アドレス**：MLflow の画面は、データベースの写しを開いた 2 つ目の MLflow（ポート 4832）から取り込み、アドレスバーには記録サーバーの `localhost:4830` を出しています。中身は同じ MLflow の画面です。
  - **uvicorn の停止**：取り込みでは Ctrl+C を送れないので、uvicorn 自身の終了処理（`should_exit`）で止めています（`serve.py`）。動画では Ctrl+C で、出ている終了のログは本物です。
  - **本番の申込の流し方**：11/1〜11/14 の本番の申込（合成）を、11/15 にチェックアウトと同じ形で API に流しています（`scripts/replay.py`。実際の本番ではなく、記録した申込を流し直す検証です）。1 回の送信は実際には 56〜64 秒かかりました。
  - 出力が出てくる間隔と、作業の時刻（カットで時計が進みます）。
  - カットの後に出来上がっている形で見せたもの：API と運用の画面（`app/`）・`config/serving.json`・`credit/routing.py`（乱数の版）・`scripts/replay.py`・`tests/conftest.py`、`credit/drift.py`（ミスの版）・`credit/monitor.py`、`tests/test_api.py`。中身は実際に動かしたものです。

## ぼかし（編集でかけたもの）

ありません。申込者は架空の ID（`C-209091` など）と合成した属性だけで、名前・住所・電話番号はデータにもありません。アドレスバーは開発中の `localhost:4830`・`localhost:4831` だけです。

## データについて（合成）

- `scripts/make_data.py`（乱数の種は固定で、何度作っても同じ）：EC の後払いの申込 18,302 件（2025-10-01〜2026-09-30、1 日平均 50 件）と、支払いの結果（未払い 5.3%）。本番の申込 1,409 件（2026-11-01〜11-14、1 日平均 100 件、同じ申込者の再申込を含む）。
- 申込者の属性：年齢・年収（万円、自己申告の想定）・職業（6 種類）・商品カテゴリー（6 種類）・注文金額・過去の利用回数と延滞回数・深夜の注文・届け先と請求先が同じか。
- 未払いの確率（データを作るための式で、モデルには渡しません）：職業・カテゴリー・年収・月の収入に対する注文金額・若さ・過去の延滞・深夜の注文・**初めての利用で届け先が別（なりすましの疑い）** など。
- **ドリフト**：2026-07 から、新しい加盟店（ゲーム・ホビー）のキャンペーンで若い申込者（平均 24 歳）が増える設定です（7〜9 月は申込の 15%、11 月は 45%）。
- データの作り方は、モデルや監視の結果を見てから変えていません（champion と challenger の順番は、実際の結果に合わせて決めました）。

## 録画の手順

1. `npm run dev` で一覧ページを開き、「後払い審査モデルの運用基盤の開発（MLflow・ドリフト監視・段階的な切り替え）」を再生します（または `public/videos/ai-credit-mlops/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 企画とデータ | VS Code | README・`pyproject.toml`・企画メモ（PD < 0.12 で承認・別名で切り替え・シャドー → カナリア・PSI 0.25 で再学習）→ 合成データの作り方 → `python scripts/make_data.py`（18,302 件・本番 1,409 件）→ `data/applications.csv`（年収は万円） | |
| 2 学習と MLflow | VS Code・Chrome | 学習のパイプライン（時間で分ける）に MLflow に記録する部分を入力（パラメーター・指標・監視の基準・モデルカード・登録）→ `credit/registry.py`（別名で読み込む）→ `mlflow server` → `python -m credit.train --model hgb --alias champion` → MLflow の Runs・run（指標・パラメーター・reason）・モデルレジストリ（Version 1 @champion） | **MLflow のエラー**：skops の untrusted types → `skops_trusted_types` で 3 つの型だけ信頼 → version 1 |
| 3 推論 API | VS Code | `app/main.py`（起動時に別名で読み込み・申込は円・PD < 0.12 で承認）→ `tests/test_parity.py` を入力 | **学習と推論の食い違い**：差 最大 0.375・承認率 90.5% → 99.5% → 万円に直して合格 |
| 4 challenger とシャドー | VS Code・Chrome | `python -m credit.train --model logreg --alias challenger`（AUC 0.734 → 0.752）→ MLflow の Runs とモデルレジストリ（@champion・@challenger）→ `config/serving.json` を shadow に → `uvicorn` → 11/1〜11/7 の申込を送信 → 運用の画面（判定の一致 91.6%） | |
| 5 カナリア | VS Code・Chrome | canary 10% に → `credit/routing.py`（乱数）→ `tests/test_routing.py` を入力 → uvicorn を再起動 → 11/8〜11/14 の申込を送信 → 運用の画面（橙が challenger・モデルが変わった人 0 人） | **同じ人の結果が変わる**：24 回 champion・6 回 challenger → ハッシュで固定して合格 |
| 6 ドリフトの監視 | VS Code | `credit/monitor.py`（基準は MLflow に記録した学習データ）・`credit/drift.py` → `python -m credit.monitor`（すべて安定・どのビンも 10%）→ `tests/test_drift.py` を入力 | **ドリフトが見えない**：PSI 0.000 → ビンの境目を学習データで固定して合格 |
| 7 再学習とテスト | VS Code・Chrome | `python -m credit.monitor`（年齢 0.592・スコア 0.423 → 再学習のトリガー → version 3）→ MLflow のモデルレジストリ（v3 は別名なし）・Runs・run の reason・モデルカード → 運用の画面のドリフト → `tests/test_api.py` → `pytest`（6 件合格） | |

チャプター：0:00 オープニング／0:06 企画とデータ／0:32 学習と MLflow／2:18 推論 API／3:24 challenger とシャドー／4:19 カナリア／6:06 ドリフトの監視／7:32 再学習とテスト

### 日本語入力（Microsoft IME と同じ流れ）

コードのコメント・docstring・テストのメッセージ（「スコアの差 最大 …」「同じ申込者 … に …」など）は、ローマ字入力 → 変換 → 確定の流れで入力しています（`js/scenario.js` の `JA`）。

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。

## プロジェクトと取り込みについて

- `node tools/snapshots/ai-credit-mlops/capture.js [作業フォルダー]` で、作業フォルダーのプロジェクトを段階ごとに実行し直して `js/runs.js`・`js/app-snapshot.js`・`assets/mlflow/` を作り直せます（ポート 4830・4831・4832 を使い、終わるとサーバーはすべて止めます。15〜20 分かかります）。`node tools/snapshots/ai-credit-mlops/build-files.js` で `js/files.js` を作り直せます。
- 作業フォルダー（既定は `C:/Users/Administrator/Documents/movie-work/ai-credit-mlops/credit-mlops`）に、uv で仮想環境（`.venv`）を作って `uv pip install` でパッケージを入れています。このリポジトリの package.json・node_modules には何も追加していません。MLflow のデータベース（`mlflow.db`）と成果物（`mlartifacts/`）も作業フォルダーの中だけです。
- この PC の古い C++ ランタイム（msvcp140.dll）でも、MLflow 3.18・pyarrow 26・scikit-learn 1.9 の wheel は問題なく動きました（DLL のコピーやインストールはしていません）。
- ライセンス：MLflow・pyarrow は Apache-2.0、scikit-learn・pandas・NumPy・SciPy・Starlette・uvicorn・Jinja2・httpx は BSD-3-Clause、FastAPI・pydantic・pytest・skops は MIT。学習済みのモデルやデータセットはダウンロードしていません（モデルはこの PC で学習、データは自作のコードで合成）。MLflow の画面の favicon と Font Awesome のフォント（`assets/mlflow/`）は、MLflow のパッケージに入っているものです。
- 範囲外（このデモでは作っていないもの）：実際の与信の審査基準・信用情報機関への照会・本人確認、承認と否決の業務の画面、モデルの昇格の承認の流れ、本番のサーバーと監視の通知。審査モデルの説明（判定の理由）は、モデルカードに「必要」と書くところまでです。
