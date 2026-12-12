# mihon-gas — 法人注文メールの取り込みと朝のまとめ（Google Apps Script）

みほん生活館（架空の生活雑貨チェーン）の法人営業の共有アドレス（`houjin@example.invalid`）に届く、
法人注文フォームのメールを Google Apps Script で自動化する。

- **取り込み**（`importOrders`、10 分おき）：Gmail のフィルタで「受注」ラベルが付いたメールの本文を読み、
  スプレッドシート「受注一覧」に 1 注文 1 行で足す。書き込みは `setValues` でまとめて 1 回
- **突き合わせ**（`auditOrders`）：受注ラベルのメールが、すべて受注一覧にあるか
- **朝のまとめ**（`sendMorningSummary`、毎朝 7 時台）：前日の注文の件数・合計数量と、納品希望日が近い注文を、
  営業チーム（`eigyo@example.invalid`）にメールで送る
- **トリガー**（`setupTriggers`）：上の 2 つの時間主導型トリガーを作り直す

## ファイル
- `src/`：Apps Script のコード（clasp の `rootDir`）。`appsscript.json` はマニフェスト
- `tests/`：テスト（`npm test`）
- `tools/gas-local/`：ローカルの実行環境（開発用。SpreadsheetApp・GmailApp などの一部を Node で用意し、`data/` の JSON を読み書きする）
- `devtools/make_mailbox.js`：開発用のメールとシート（すべて架空）

## 使い方
- `npm run seed`：開発用のメールとシートを作る
- `npm run gas -- <関数名>`：関数をローカルで実行する（実行ログと、送ったメール）
- `npm run sheet -- 受注一覧`・`npm run mail -- <注文番号>`・`npm run triggers`：シート・メール・トリガーを見る
- 本番：`clasp push` で Apps Script のプロジェクトに送り、エディタで `setupTriggers` を 1 回実行する。
  シートの ID はスクリプト プロパティの `SHEET_ID`
