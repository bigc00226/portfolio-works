# 制作プロセス デモ — 自主開発（美容室チェーン向け予約システム）美容室チェーン向け 予約・顧客管理システムの開発（予約枠の競合防止）

> 一覧ページ（`/`）と再生ページ（`/watch/sys-salon-booking`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/sys-salon-booking/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 39 秒です。画面の時刻は 2026/11/01 13:00 から 14:53 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、美容室チェーン向けの Web 予約と予約台帳（Next.js + PostgreSQL）の **核心部分** を再生します。
店・スタッフ・お客様・電話番号などのデータは **すべて架空** です（実在の店・会社・人とは関係ありません）。

**要件・データ設計 → 空き枠の計算 → 予約 API・予約画面 → スタッフ画面 → 同時予約の防止 → 動作確認**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/sys-salon-booking/project/`（完成形）と、動画の途中の状態（3 つのミスが残っている状態から順に直す）を作る `stages.js`。
    VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です（動画の最初に 3 か所だけある `// TODO` の行は、入力するコードを書く前の状態で、入力し終えると実際に動かしたコードと同じになります。再生中に照合しています）。
  - **ターミナルの出力**：`npm run db`・`db:reset`・`test`・`dev`・`test:race`・`db:migrate` の出力と、開発サーバー・DB サーバーのログは、
    各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/sys-salon-booking/capture-app.js`。色も実際の出力のまま）。
  - **アプリの画面**：予約画面・確認画面・完了画面・409 のメッセージ・スタッフ画面（UTC のまま／日本時間に直した後）は、動いているアプリを Chrome（ヘッドレス）で操作し、
    その時点の DOM と CSS を取り込んだものです（`js/site-snapshot.js`、スクリプトは除去）。空き枠 API の応答（JSON）も実際の応答です。
  - 使ったもの：Next.js 16.4.6（webpack）・React 19.3.1・pg 8.23.1・PGlite 0.6.0（WebAssembly の PostgreSQL 19.0）・pglite-server（@electric-sql/pglite-socket 0.3.0）・Node.js 22。
  - **同時予約（二重予約）は本当に起きたもの** です。5 件を同時に送るテストで、直す前は 5 件とも 201 になりました（録画に使った実行。タイミングで起きる不具合のため、
    事前の計測では起きない回もありました）。直した後は 5 回とも「201 が 1 件・409 が 4 件」。409 が排他制約から来ていることも、
    23P01 の処理を外した状態で `conflicting key value violates exclusion constraint "bookings_no_overlap"`（23P01）になることで確かめています。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。
  - ターミナルの名前（db・dev・powershell）と、作業フォルダーのパス（実際の作業フォルダーを `C:\dev\salon-booking` と表示）。
  - Chrome の JSON の表示（中身は実際の応答）。
  - フォームへの入力の途中経過（取り込んだ画面の入力欄に文字を入れて見せ、入力後は取り込んだ状態そのものに切り替えています）。
  - 開発サーバーのログは、その行が出たときの操作に合わせて表示しています（行そのものは実行時のもの。取り込みのときの再読み込みによる `GET /book` などの行も含みます）。

## ぼかし（編集でかけたもの）

| 箇所 | 内容 |
| --- | --- |
| お客様の情報 | 予約画面のお名前・電話番号（入力中も）、確認画面・完了画面、スタッフ画面のタイムラインと予約一覧のお客様名（いずれも架空） |
| ネットワークのアドレス | `next dev` の出力の「Network:」に出る PC のアドレス |

アドレスバーは開発中の `localhost:3000` だけで、公開サイトのアドレスは出てきません。

## 録画の手順

1. `npm run dev` で一覧ページを開き、「美容室チェーン向け 予約・顧客管理システムの開発（予約枠の競合防止）」を再生します（または `public/videos/sys-salon-booking/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件・データ設計 | VS Code | README と予約ルール（シフトの中・休憩やほかの予約と重ならない・30 分ごと・同時なら先の 1 件・日本時間）→ テーブル（`001_init.sql`：予約は timestamptz と status）→ 開発用データ（`seed.sql`）→ `npm run db`（PGlite を DB サーバーとして起動）→ `npm run db:reset` | |
| 2 空き枠の計算 | VS Code・Chrome | `availableStarts` を入力 → 単体テスト（node:test）→ 休憩と確定済みの予約を日本時間の分で取り出す SQL（UNION ALL）→ `npm run dev` → 空き枠 API の応答 | **シフトの終わりを越える枠**：開始時刻だけで判定して 18:30 開始のカラー（90 分）が出る（`'18:30' !== '17:30'`）→ `t + minutes <= shift.end` に直して 4 件とも合格 |
| 3 予約 API・予約画面 | VS Code・Chrome | 予約 API（空き枠をもう一度確認 → お客様と予約を 1 つのトランザクションで登録）、BEGIN / ROLLBACK、電話番号での名寄せ（ON CONFLICT）、入力チェック → 予約画面でカラー・MISAKI・11/5 15:00 を予約（201） | |
| 4 スタッフ画面 | VS Code・Chrome | 予約台帳（スタイリスト別のタイムライン 10:00〜20:00 と予約一覧） | **時刻が 9 時間ずれる**：`toISOString()`（UTC）で 01:00〜 と表示され、タイムラインに出ない → `Intl.DateTimeFormat`（Asia/Tokyo）に直す |
| 5 同時予約の防止 | VS Code | 同じ枠（11/6 AOI 11:00）に 5 人分を同時に送るテスト | **二重予約**：5 件とも 201（チェックと登録の間にほかの申込みが入る）→ 排他制約 `EXCLUDE USING gist (stylist_id WITH =, tstzrange(starts_at, ends_at) WITH &&) WHERE (status = 'confirmed')`、23P01 → 409、DB サーバーで btree_gist を読み込む → `npm run db:migrate` → 201 が 1 件・409 が 4 件 |
| 6 動作確認 | VS Code・Chrome | 予約画面の 409 の処理 → B さんが確認画面にいる間に A さんが同じ 11/7 RYO 13:00 を予約 → B さんの「予約する」が 409（メッセージと空き枠の出し直し）→ B さんは 15:00 で予約 → 予約台帳（11/7） | |

チャプター：0:00 オープニング／0:05 要件・データ設計／0:56 空き枠の計算／2:30 予約 API・予約画面／4:08 スタッフ画面／4:57 同時予約の防止／6:30 動作確認

### 日本語入力（Microsoft IME と同じ流れ）

コードのコメント（「空き枠と同じ判定（シフト・休憩・ほかの予約）」「時間が重なる予約は、排他制約（23P01）でデータベースが弾く」など）と、
予約画面のお名前（変換候補から選ぶ字・かなのまま確定する名前）は、ローマ字入力 → 変換 → 確定の流れで入力しています（`js/scenario.js` の `JA`・`NAME`）。

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。

## アプリと取り込みについて

- `node tools/snapshots/sys-salon-booking/capture-app.js [作業フォルダー]` で、作業フォルダーのアプリを段階ごとに実行し直して `js/runs.js` と `js/site-snapshot.js` を作り直せます
  （ポート 3000 と 5432 を使います）。`node tools/snapshots/sys-salon-booking/build-files.js` で `js/files.js` を作り直せます。
- 作業フォルダー（既定は `C:/Users/Administrator/Documents/movie-work/sys-salon-booking/salon-booking`）の依存パッケージ（pg・PGlite・pglite-socket・@types/pg。いずれも JavaScript / WebAssembly で、ネイティブのバイナリーはなし）は作業フォルダー側に入れてあり、
  このリポジトリの package.json・node_modules には何も追加していません。next・react はこのリポジトリの node_modules をジャンクション経由で使っています。
- そのため Turbopack（ワークスペースの外のパッケージを読まない）ではなく `next dev --webpack` で動かしています。
- 予約画面の「今日」は `.env.development.local` の `APP_TODAY=2026-11-01`（動画の日付）で固定しています。
- PGlite は 1 セッションのデータベースなので、アプリの接続プールは 1 本（`max: 1`）です。同時の申込みは、接続を順番に使いながら問い合わせが交互に進むため、チェックと登録の間に割り込みが起きます。
