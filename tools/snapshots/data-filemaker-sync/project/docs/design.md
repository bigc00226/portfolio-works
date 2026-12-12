# 設計：FileMaker → BigQuery

## 取り出し方
- **Data API**（HTTPS と JSON）を使う。ODBC でも SQL で取り出せるが、実行する環境に FileMaker の ODBC ドライバを
  入れる必要がある。Data API なら、Cloud Run ジョブから HTTPS だけで呼べる
- FileMaker 側に **API 用のレイアウト** を作ってもらう（`取引先_API`・`見積_API`・`明細_API`）。
  レイアウトにあるフィールドだけが返るので、画面の変更に引きずられない
- アカウント `api_sync`：Data API だけを許可し、権限セットは読み取りだけ。パスワードは Secret Manager

## Data API の決まり（Claris の Data API ガイドより）
- ログイン：`POST …/sessions`（Basic 認証）→ トークン。以後は `Authorization: Bearer <トークン>`
- レコードの範囲：`GET …/layouts/<レイアウト>/records?_offset=1&_limit=100`（`_limit` の既定は 100）
- 応答：`response.dataInfo`（`foundCount` など）と `response.data[]`（`fieldData`・`portalData`・`recordId`）
- ポータルの行は `portalData` に入り、フィールド名は `テーブル::フィールド`

## BigQuery
- データセット `filemaker_raw`：FileMaker のテーブルをそのままの形で（列名は英語に）
- 見積明細は、見積につながる **子テーブル**（`quote_id` が外部キー。主キー・外部キーは NOT ENFORCED）
- 毎時 5 分に実行（Cloud Run ジョブを Cloud Scheduler から）。毎回、全件を入れ替える
