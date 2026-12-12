# 制作プロセス デモ — 自主開発（kintone と基幹システムの連携）kintone と基幹システムの取引先の同期（REST API・1 万件を超えるレコード・差分の更新）

> 一覧ページ（`/`）と再生ページ（`/watch/kintone-api-sync`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/kintone-api-sync/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 35 秒です。画面の時刻は 2026/11/10 19:10 から 19:52 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** で、架空の生活雑貨チェーン「みほん生活館」の基幹システムが毎晩書き出す **取引先の CSV**（1 万 2 千社）を、kintone の **取引先マスタ** のアプリに反映する同期のスクリプトを TypeScript で作ります。作るものは次のとおりです。

- **同期**（`src/sync.ts`、`npm run sync -- <CSV>`。本番は毎晩 22:00 に実行）
  - `@kintone/rest-api-client` と API トークン（レコードの閲覧・追加・編集）で、kintone の取引先を全件読む
  - CSV の行と取引先コードで突き合わせ、新しい取引先は **追加**（`addAllRecords`）、基幹で変わった取引先は **更新**（`updateAllRecords`）。削除はしない（取引停止は取引区分で）
  - 何件追加・更新したか、読めなかった値はどの行かを出す
- **CSV の読み方**（`src/csv.ts`）：UTF-8（BOM 付き）・1 行目が見出し（csv-parse）
- **レコードへの変換**（`src/record.ts`）：基幹が正の項目（`OWNED`）、金額の正規化（`toAmount`）、kintone の今の値との差分（`diff`）
- **テスト**：vitest

実行・画面の確認で 3 つのミスを見つけて直します。
会社・取引先は **すべて架空** です（実在の会社とは関係ありません）。

**要件と設計（基幹の CSV・取引先マスタ）→ 1 万件を超える読み出し（offset の上限）→ 途中で止まる更新（与信限度額の値）→ 営業の担当が戻る（差分だけ更新）→ 動作確認（もう一度実行）**

## 最初に確認していただきたいこと（本物と再現）

- **本物の kintone（cybozu.com）では動かしていません。** kintone はクラウドのサービスで、契約とログインが必要なためです。
  - **代わりに、自作の kintone-local**（`tools/kintone-local/`）で動かしています。cybozu developer network の公開の仕様をもとに、開発に使う部分（REST API・画面）だけを作ったローカル専用のサーバーです。仕様に合わせたところと違うところは `tools/kintone-local/README.md` に書いています。
  - 動画に関係するところでは、次の動きを仕様のとおりにしています。
    - レコードの一括取得の `offset` は 10,000 まで（超えると 400）。1 回に読めるのは 500 件まで
    - 1 回で追加・更新できるのは 100 件まで、`bulkRequest` は 20 件まで。1 回の `bulkRequest` の中で 1 つでも失敗すると、その回はすべて取り消し（前の回の分は残る）
    - 数値フィールドに数字でない値を送ると、そのレコードのエラー（`records[n].フィールド.value`）
    - API トークンで更新したレコードの更新者は「Administrator」
  - **`@kintone/rest-api-client`（7.0.1）は本物** を、そのサーバーに向けて実行しています。`getAllRecords`（レコード ID の順に 500 件ずつ）・`addAllRecords` / `updateAllRecords`（2,000 件ずつ `bulkRequest` で送る）と、途中で失敗したときの `KintoneAllRecordsError`（`processedRecordsResult`・`unprocessedRecords`・`errorIndex` など）は、ライブラリのそのままの動きと出力です。
- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/kintone-api-sync/project/` が完成形です。動画の途中の状態は `stages.js` が作ります（3 つのミスが残っている最初の版 → 順に直す）。
    - VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です。
    - 入力し終えると、実際に動かしたその段階のファイルと同じになります（再生中に照合しています）。
  - **ターミナルの出力**：各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/kintone-api-sync/capture.js`。色も実際の出力のまま）。実行したのは次のコマンドです。
    - `npm run seed`（開発用のデータと今夜の CSV）・`npm run kintone`（kintone-local。「kintone」タブの出力はそのサーバーのアクセスの記録）
    - `npm run sync -- data/torihiki_20261110.csv`・`npm test`
    - `Get-Content data\torihiki_20261110.csv -TotalCount 6`・`(Get-Content data\torihiki_20261110.csv -Encoding UTF8)[10451]`
    - vitest の開始時刻と、エラーに出る HTTP の Date ヘッダーだけは、実際に動かした時刻ではなく画面の時刻に置き換えています。
  - **kintone の画面の中身**：一覧と詳細の画面は、同期を実行したあとの kintone-local の画面をブラウザ（Puppeteer）で開いたものです（`js/site-snapshot.js`）。担当営業・更新者・更新日時・与信限度額は、同期が書いたそのままです。
  - **3 つのミスは、本当に起きた結果** です（直した後の結果も実際の実行結果）。
    1. **1 万件を超えると読めない**
       - ミス：kintone の全件を `order by $id asc limit 500 offset …` で 500 件ずつ読んでいた。21 回（10,500 件）読んだあと、`offset 10500` の 22 回目が **400（CB_VA01：offset の値は 10000 以下）**。取引先は 12,180 件。
       - 修正：`client.record.getAllRecords({ app })`。条件も並べ替えもなければ、ライブラリが「`$id` > 最後に読んだ ID」で 500 件ずつ読む（offset を使わない）。25 回で 12,180 件。
    2. **更新が 10,000 件で止まり、途中まで反映される**
       - ミス：CSV の値をそのまま送っていた。12,180 件の更新のうち、**records[10450]**（C-20451）の与信限度額が `"1,200,000"`（基幹の画面で手で入力した値）で「数字でなければなりません」。`updateAllRecords` は 2,000 件ずつの `bulkRequest` で送るので、**10,000 件は更新済み・2,180 件は未更新** のまま止まった（`numOfProcessedRecords: 10000`・`numOfAllRecords: 12180`）。kintone-local のログでは、更新の `bulkRequest` が 5 回 200 のあと 400。
       - 修正：`toAmount` で全角（`３，０００，０００`）・桁区切りのカンマ・「円」を直して数値に。読めない値（C-21890 の「要確認」）は送らずに、CSV の行と取引先コードを出して、ほかの行は止めない。もう一度実行して「完了」（新しい 220 件は前の回で追加済み）。
    3. **営業が kintone で変えた担当営業が、基幹の古い担当に戻る**
       - ミス：CSV の担当者コードを担当営業に入れ、しかも毎回すべての取引先を全項目で上書きしていた（12,400 件）。11/6 に高橋さんが引き継いだ C-10457 の担当営業が、基幹の古い担当（伊藤 大輔）に戻った（メモには「伊藤さんから引き継ぎ」、更新者は同期の Administrator）。
       - 修正：同期するのは基幹が正の項目だけ（`OWNED`：取引先コード・取引先名・住所・与信限度額・支払条件・取引区分・基幹更新日）。kintone からもその項目だけ読み、`diff` で変わった取引先の変わった項目だけ更新する。開発用のデータを今夜の前に戻して（kintone-local を止めて `npm run seed`）実行すると、**追加 220 件・更新 689 件・変わらない 11,491 件**（更新の `bulkRequest` は 1 回）。C-10457 の担当営業は高橋 遥のまま、C-20451 の与信限度額は 1,200,000 円。同じ CSV でもう一度実行すると、追加 0 件・更新 0 件。
  - 使ったもの：Node.js 22、TypeScript 6.0.3、tsx 4.23.15、@kintone/rest-api-client 7.0.1、csv-parse 7.0.3、vitest 5.1.2、Puppeteer（画面の記録）。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。
  - **kintone の画面の見た目** は、kintone ヘルプ（jp.kintone.help）の画面写真をもとにした再現です（CSS・アイコンは自作）。ロゴと favicon だけは kintone ヘルプが使っているファイルです（`tools/favicons.js` に取得元）。
  - kintone-local が出すエラーの文面（「offset の値は 10000 以下である必要があります。」など）は再現です。エラーの形（`id`・`code`・`message`・`errors`）とエラーコードは本物と同じにしています。
  - 画面のアドレスは kintone-local の `localhost:4796` のまま表示しています（本物の kintone の `〇〇.cybozu.com` ではありません）。API トークンは開発用の架空の値です。
  - 本番の実行（毎晩 22:00 のタスクスケジューラ）と本番の API トークンは README に書いた設計で、動画の中では動かしていません。
  - ターミナルの名前と作業フォルダーのパスは変えています（実際の作業フォルダーを `C:\dev\torihiki-sync` と表示）。

## ぼかし（編集でかけたもの）

ありません。API トークンとパスワードは開発用の kintone-local のもの（架空）です。

## データについて

- 開発用のデータと今夜の CSV は `devtools/seed.mjs`（`npm run seed`）が決まった乱数の種（20261110）から作った架空のものです。
  - 取引先マスタ（アプリ 31）：12,180 件（C-10001〜C-22180）。10/13 に基幹から入れた値で、そのあと約 300 件は営業が kintone で担当営業を変えている。
  - 今夜の CSV（`data/torihiki_20261110.csv`・UTF-8・BOM 付き・改行 CRLF）：12,400 行。新しい取引先 220、基幹で変わった取引先 689（移転・与信限度額・支払条件・取引区分）。与信限度額を手で入力した行が 4 行（`"1,200,000"`・`３，０００，０００`・`"800,000円"`・`要確認`）。
  - 会社名は架空の言葉の組み合わせ、住所の市（桜ヶ丘市・虹ヶ丘市など）は実在しない市です。
  - ユーザー：Administrator と、架空の営業 6 人。

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/kintone-api-sync/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件と設計 | VS Code → Chrome | README（毎晩・追加と更新・担当営業は kintone の項目）→ `apps.mjs`（API トークン・フィールド）→ 開発用のデータと CSV → kintone-local を起動 → CSV の先頭 → 取引先マスタ（12,180 件）→ `sync.ts`・`record.ts` | |
| 2 1 万件を超える読み出し | VS Code | 同期 → 400（CB_VA01）→ ログ（22 回目が 400）→ `getAllRecords` | **offset で読む** → レコード ID の順に読む |
| 3 途中で止まる更新 | VS Code | 同期 → `KintoneAllRecordsError`（10,000/12,180 件）→ 与信限度額 → ログ（5 回 200 のあと 400）→ CSV の 10,452 行目 → `toAmount` と読めない値の報告 → テスト 3 件 → 同期が「完了」 | **手で入力した金額** → 数値に直し、読めない値は報告 |
| 4 営業の担当が戻る | Chrome → VS Code → Chrome | C-10457 の担当営業が伊藤に → `OWNED` と `diff` → テスト 4 件 → データを戻して同期（追加 220・更新 689）→ C-10457 は高橋のまま・C-20451 は 1,200,000 円 | **全件・全項目を上書き** → 基幹の項目の差分だけ |
| 5 動作確認 | Chrome → VS Code | 取引先マスタ（12,400 件）→ もう一度同期（追加 0・更新 0）→ ログ（読み出しだけ） | |

チャプター：0:00 オープニング／0:05 要件と設計（基幹の CSV・取引先マスタ）／1:05 1 万件を超える読み出し（offset の上限）／1:40 途中で止まる更新（与信限度額の値）／4:45 営業の担当が戻る（差分だけ更新）／7:16 動作確認（もう一度実行）

## 参考にした資料

- offset の上限（1 万）と、レコードを一括で取得する方法（レコード ID を利用する方法・カーソル）：https://cybozu.dev/ja/kintone/tips/best-practices/kintone-get-records-with-offset-limitation/
- @kintone/rest-api-client（`getAllRecords`・`addAllRecords`・`updateAllRecords`・`KintoneAllRecordsError`）：https://github.com/kintone/js-sdk/tree/main/packages/rest-api-client
- 複数のアプリへのレコードの一括処理（bulkRequest：20 件まで、途中で失敗するとすべて取り消し）：https://cybozu.dev/ja/kintone/docs/rest-api/records/bulk-request/
- kintone の画面（見た目の参考）・ロゴと favicon：https://jp.kintone.help/k/ja/

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
