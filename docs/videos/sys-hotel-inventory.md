# 制作プロセス デモ — 自主開発（旅館・小規模ホテル向け）旅館の客室在庫・料金の一元管理 API の開発（予約サイト連携・二重予約の防止）

> 一覧ページ（`/`）と再生ページ（`/watch/sys-hotel-inventory`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/sys-hotel-inventory/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 8 分 12 秒です。画面の時刻は 2026/11/09 20:00 から 22:17 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、旅館の客室在庫・料金の一元管理 API（FastAPI ＋ PostgreSQL）の **核心部分** を再生します。
旅館（旅館みほん）・予約サイト（みほんトラベル・たびサンプル）・客室・料金・予約・お客様（サンプル タロウ など）は **すべて架空** です（実在の旅館・予約サイト・人とは関係ありません。旅館名と予約サイト名は Web で検索して、同じ名前の実在の旅館・サイトがないことを確かめました。実在の予約サイトの名前は使っていません）。

**要件・データ設計 → 料金のルール → 予約の Webhook と在庫 → 再送と同時の配信 → 在庫の配信（outbox） → 動作確認**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/sys-hotel-inventory/project/`（完成形）と、動画の途中の状態（3 つのミスが残っている状態から順に直す）を作る `stages.js`。VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です（`TODO` の 2 か所は入力する前の状態で、入力・修正し終えると実際に動かしたコードと同じになります。再生中に照合しています）。`app/static/htmx.min.js` は npm の htmx.org 2.0.11 そのもので、VS Code では中身を表示していません。
  - **ターミナルの出力**：`npm run db`・`python scripts/db.py reset`・`pytest`・`uvicorn`・`scripts/resend_race.py`・`scripts/send_webhook.py`・`scripts/mock_sites.py`・`python -m app.worker` の出力は、各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/sys-hotel-inventory/capture.js`。色も実際の出力のまま）。
  - **再送は本物の同時リクエスト** です。`scripts/resend_race.py` がスレッド 3 本を `threading.Barrier` でそろえ、同じイベント（同じ `X-Event-Id`・同じ署名）を開発サーバー（uvicorn。同期の処理はスレッドで並行に動き、DB の接続も別々）へ同時に送っています。直す前は同じ予約番号から予約が 2 件でき（3 通目は処理済み）、直した後は 1 件だけでした。重なり方は実行ごとに変わります。取り込みのツールは重なるまで（開発用データを入れ直して）実行し直し、重なった実行を動画に使っています（この取り込みでは 1 回目で重なりました）。
  - **管理画面**：管理画面（Jinja2 ＋ HTMX）は、動いているアプリを Chrome（ヘッドレス）で操作し、その時点の DOM と CSS を取り込んだものです（`js/site-snapshot.js`、スクリプトは除去）。セルを押したときの入力欄・保存後のセル・送信の一覧は、HTMX が実際に書き換えた後の画面です。
  - **3 つのミスは本当に起きたもの** です（テストと同時の再送で見つけ、直した後のテストと実行も実際の結果）。
    1. 最終泊：たびサンプルの `stay_to`（最終泊）をチェックアウトの日として扱い、12/30〜1/1 の予約が 2 泊になった → `stay_to` の翌日をチェックアウトに。
    2. 宿泊日のずれ：みほんトラベルの `2026-12-24T00:00:00+09:00` を UTC にしてから日付にしたため 12/23 になり、前の日の在庫を減らした → 宿の時刻（Asia/Tokyo）に直してから日付に。
    3. 再送の二重予約：「処理済みか」を確かめてから予約を作ってコミットし、イベントの記録はその後だったため、同時に届いた同じイベントがどれも「まだ」と判断した → 処理の前にイベント ID を記録（`INSERT … ON CONFLICT DO NOTHING RETURNING`、サイト × イベント ID の一意制約）、予約にもサイト × 予約番号の一意制約。
  - 使ったもの：Python 3.12.16（uv 0.13.10 の仮想環境、`movie-work/toolchains`）・FastAPI 0.165.0（Starlette 1.10.0）・uvicorn 0.54.0・SQLAlchemy 2.1.9・psycopg 3.3.9（psycopg-binary）・Jinja2 3.1.6・python-multipart 0.0.34・httpx 0.29.0・pytest 9.2.0・htmx 2.0.11・PGlite 0.6.0（WebAssembly の PostgreSQL）・pglite-server（@electric-sql/pglite-socket 0.3.0）・Node.js 22.23（pglite-server を動かすため）。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。VS Code の Python の色分けと自動インデントは共通の部品による再現です。
  - ターミナルの名前（db・powershell・dev・sites・worker）、プロンプトの `(.venv)`、作業フォルダーのパス（実際の作業フォルダーを `C:\dev\hotel-inventory` と表示）。
  - **開発サーバーの停止と起動**：動画では `uvicorn app.main:app --port 4713` を Ctrl+C で止めて起動し直しています。取り込みでは、コンソールのないプロセスから Windows の Ctrl+C（と uvicorn の `--reload` の再起動）が使えないため、`tools/snapshots/sys-hotel-inventory/serve_uvicorn.py` で同じ設定の uvicorn を起動し、Ctrl+C と同じ終了処理（`should_exit`）を呼んでいます。表示している行は、どれも uvicorn 自身の出力です。
  - uvicorn は `--use-colors`、pytest は `PY_COLORS=1` で、VS Code のターミナルと同じ色で出力しています（動画のコマンドには付けていません）。
  - 入力欄への入力の途中経過（入力後は取り込んだ状態そのものに切り替えています）。管理画面の 2 秒ごとの更新は、取り込んだ時点の画面に切り替えて表しています。
  - 開発サーバー・ワーカー・予約サイトのモックの出力は、その行が出たときの操作に合わせて表示しています（行そのものは実行時のもの）。

## ぼかし（編集でかけたもの）

管理画面の予約一覧の **お客様の名前** をぼかしています（架空の名前ですが、個人情報に見えるため）。VS Code に出るサンプルの JSON とテストのお客様名は「サンプル タロウ」「テスト ハナコ」などの見本の名前です。
アドレスバーは開発中の `localhost:4713` だけで、公開サイトのアドレスは出てきません。

## データについて

- 客室タイプ（和室 8 畳 6 室・和室 10 畳 4 室・露天風呂付き客室 2 室）、1 人あたりの料金（平日・休前日・特定日）、1 名利用の加算・3 名以上の割引・連泊割は、このデモのために決めた架空の料金です（入湯税などの税は扱っていません）。休前日は土曜と祝日の前日、特定日は 12/30〜1/2 です。
- 予約サイトの Webhook の形（みほんトラベルは時刻つきの checkin / checkout、たびサンプルは最終泊までの stay_from / stay_to）、署名の方式（本文の HMAC-SHA256 を `X-Signature` に）、再送の条件（3 秒以内に応答がなければ再送）は、このデモのために決めた架空の仕様です。実在の予約サイトの API に合わせたものではありません。
- 開発用の予約 5 件（`scripts/db.py`）とテストのデータも架空です。

## 録画の手順

1. `npm run dev` で一覧ページを開き、「旅館の客室在庫・料金の一元管理 API の開発（予約サイト連携・二重予約の防止）」を再生します（または `public/videos/sys-hotel-inventory/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件・データ設計 | VS Code | README と要件（在庫・全泊か 0 泊か・差分・料金・2 つのサイトの形・署名と再送・宿の日付・outbox）→ 予約サイトの設定 → 客室タイプと料金 → テーブル（在庫の制約・受け取ったイベント・outbox）→ DB の接続（プリペアドステートメントなし）→ `npm run db` → `scripts/db.py reset`（開発用の予約 5 件） | |
| 2 料金のルール | VS Code | `night_price` を入力（宿泊日の種類 × 人数・連泊割）→ 泊数と合計 → `pytest tests/test_rates.py`（5 件合格） | |
| 3 予約の Webhook と在庫 | VS Code | `reserve` を入力（全部の夜を 1 本の条件つき UPDATE で）→ Webhook の処理（署名・変換・満室は 409）→ サイトごとの変換 → `pytest tests/test_webhooks.py` | **最終泊**（2 泊）と **宿泊日のずれ**（12/23）→ `stay_to` の翌日・宿の時刻で日付 → 4 件とも合格 |
| 4 再送と同時の配信 | VS Code・Chrome | `resend_race.py`（同じイベントを 3 通同時に）→ uvicorn → 管理画面 | **再送の二重予約**：同じ予約番号から 2 件・在庫も 2 室分 → 先にイベント ID を記録・一意制約 → 開発サーバーを起動し直し・テーブルを作り直して同時に 3 通 → 1 件だけ → `pytest tests/test_race.py`（同じイベント 3 通・最後の 1 室に 2 サイト）合格 |
| 5 在庫の配信（outbox） | VS Code | outbox への書き込み → ワーカー（SKIP LOCKED・失敗したら待って再送）→ 予約サイトのモック（たびサンプルは最初の 2 回 503）→ 503 → 再送で届く → みほんトラベルの変更（差分の 26 日・28 日だけ送る）→ `pytest tests/test_booking.py tests/test_outbox.py`（5 件合格） | |
| 6 動作確認 | Chrome・VS Code | 管理画面（残室と料金・休前日・特定日・満室・予約・送信）→ 和室 8 畳の 12/26 を 1 室止める（HTMX でセルだけ書き換え → 送信待ち → 送信済み）→ たびサンプルの取消（全泊を戻して送信）→ `pytest`（16 件すべて合格） | |

チャプター：0:00 オープニング／0:05 要件・データ設計／1:18 料金のルール／2:14 予約の Webhook と在庫／4:12 再送と同時の配信／6:07 在庫の配信（outbox）／7:07 動作確認

### 日本語入力（Microsoft IME と同じ流れ）

コードの文字列と docstring（「：空きのない夜があります」「宿の日付（宿の時刻に直してから日付にする）」）は、ローマ字入力 → 変換 → 確定の流れで入力しています（`js/scenario.js` の `JA`）。

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。

## アプリと取り込みについて

- `node tools/snapshots/sys-hotel-inventory/capture.js [作業フォルダー]` で、作業フォルダーのプロジェクトを段階ごとに実行し直して `js/runs.js` と `js/site-snapshot.js` を作り直せます（ポート 4713〜4716 を使います）。続けて `node tools/snapshots/sys-hotel-inventory/build-files.js` で `js/files.js` を作り直します。
- 作業フォルダー（既定は `C:/Users/Administrator/Documents/movie-work/sys-hotel-inventory/hotel-inventory`）に、`uv venv` の仮想環境（`.venv`）と `uv pip install -r requirements.txt`、pglite-server と htmx 用の `npm install` を入れてあり、このリポジトリの package.json・node_modules には何も追加していません。
- **PGlite と SQLAlchemy**：psycopg 3 は pglite-server にそのままつながりました（`sslmode=disable`・`gssencmode=disable`）。pglite-server は複数の接続を 1 つのセッションに流すので、psycopg の名前つきのプリペアドステートメント（`prepare_threshold`）は使わない設定にしています。テストは、`tests/conftest.py` がメモリ上の PGlite を 4715 番で別に起動して使います（pglite-server はデータベース名を区別しないため）。
- pglite-server はトランザクションの途中はその接続の問い合わせだけを通します。直す前のコードは「確かめる」と「予約を作る（コミット）」と「記録する（コミット）」が別々のトランザクションだったため、同時に届いた同じイベントの処理が実際に入り混じり、二重予約が起きました。直した後は、イベント ID の記録と予約が 1 つのトランザクションで、一意制約が 2 通目を止めます。
- 全泊か 0 泊かは、全部の夜を 1 本の条件つき UPDATE（`sold < total`）で押さえ、件数が泊数に足りなければロールバックしています。最後の 1 室に 2 つのサイトから同時に予約したときに 1 件だけ成立することは `tests/test_race.py` で確かめています。
- 範囲外（このデモでは作っていないもの）：管理画面のログイン、料金の画面での編集、予約サイトとの料金の同期、在庫の手仕舞い（販売停止）、決済。

## 使った素材のライセンス

- FastAPI（MIT）、Starlette（BSD-3-Clause）、uvicorn（BSD-3-Clause）、SQLAlchemy（MIT）、psycopg（LGPL-3.0）、Jinja2（BSD-3-Clause）、httpx（BSD-3-Clause）、pytest（MIT）、htmx（0BSD）、PGlite・pglite-socket（Apache-2.0 / PostgreSQL License）。
- アプリのアイコン（`assets/app-icon.svg`）は、このデモのために描いたものです。
