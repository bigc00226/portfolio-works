# kintone-local（kintone の開発用の代わり・自作）

kintone の動画（`kintone-*`）で、カスタマイズ・プラグイン・REST API のコードを**実際に動かす**ための、ローカル専用の
kintone の代わりです。**本物の kintone ではありません**。本物の kintone はクラウドのサービスで、手元では動かせないため、
開発に使う部分だけを cybozu developer network の仕様のとおりに作りました。

```
node tools/kintone-local/server.js --data <データのフォルダー> [--port 4796] [--user <ログイン名>]
node tools/kintone-local/examples/sample-app.js <フォルダー>   # 試し用のデータ（案件管理アプリ）
```

`http://localhost:4796/k/` で画面が開きます（localhost だけで待ち受けます）。時刻は環境変数 `KINTONE_LOCAL_NOW_FILE`
（ISO の日時を書いたファイル）で動画の時刻にできます。

## 何ができるか

- **REST API**（`/k/v1/…`）：レコード（1 件・複数・カーソル・一括 bulkRequest）、ファイル（アップロード・ダウンロード）、
  アプリ・フォーム・一覧の設定、JavaScript / CSS カスタマイズ（プレビュー → 運用環境に反映）、プラグイン（読み込み・更新・
  アプリへの追加）。認証は API トークン・パスワード認証（`X-Cybozu-Authorization`）・画面のセッション（リクエストトークン）。
- **クエリ**：`= != < > <= >= in not in like not like is empty`、`and / or`、`order by`、`limit`（500 まで）、
  `offset`（10,000 まで）、`TODAY()` などの関数。
- **画面と JavaScript API**（`window.kintone`）：レコードの一覧・詳細・追加・編集、プラグインの設定画面、アプリの設定
  （「アプリを更新」）。`kintone.events.on`、`kintone.app.record.get / set`、`kintone.api`、`kintone.plugin.app.getConfig /
  setConfig`、ヘッダーメニュー・スペースの要素など。
- 公式のツールがそのまま使えます：`@kintone/cli`（cli-kintone：`customize apply`・`plugin pack / upload`）、
  `@kintone/rest-api-client`、`@kintone/dts-gen`。

## 本物の kintone の仕様に合わせたところ（出典：cybozu developer network）

- 1 回のリクエストで取得できるレコードは 500 件まで、`offset` は 10,000 まで（レコードの一括取得）。
- 1 回で追加・更新できるレコードは 100 件まで、`bulkRequest` は 20 件まで、途中で失敗するとすべて取り消し（アプリをまたぐ API の実行）。
- カーソルは 1 回 500 件まで、同時に 10 個まで（カーソルの作成）。
- 値を変更したときのイベント（`*.change.*`）は Promise（thenable）に対応していない。表示・保存のイベントは対応している
  （イベントオブジェクトで行える操作の一覧）。最後のハンドラーが return したイベントオブジェクトだけを反映する。
- 計算・レコード番号・作成者などのフィールドは、イベントで値を書き換えても反映しない。
- `kintone.app.record.get()` / `set()` はイベントハンドラーの中では使えない（レコードの値を設定する）。
- プラグインの設定値は文字列だけ（プラグインの設定情報を保存する）。プラグインのファイルは署名（RSA・SHA-1）を確かめ、
  プラグイン ID は公開鍵の SHA-256 から作る（plugin-packer と同じ）。
- 日付は `YYYY-MM-DD`、日時は UTC で秒を切り捨てて保存する。
- 添付ファイルのフィールドの値は、レコードの追加・更新で配列ごと置き換わる（空は `[]`）。入れられるファイルキーは
  ファイルのアップロード（`POST /k/v1/file.json`）で得た一時保管のキーだけで、レコードの取得で得たファイルキーは
  ダウンロード専用（ファイルをアップロードする・フィールドの形式）。

## 再現（本物と違うところ）

- **画面の見た目**は、kintone ヘルプの画面写真をもとにした再現です（CSS・アイコンは自作）。ロゴと favicon だけは
  kintone ヘルプ（jp.kintone.help）が使っているファイルです（ローカルで表示するだけ）。
- **エラーメッセージ**の文面は、ドキュメントに載っているもの（例：`CB_IJ01 不正なJSON文字列です。`、
  `GAIA_RE01 指定したレコード（id: 33）が見つかりません。`）のほかは再現です。エラーの形（`id`・`code`・`message`・`errors`）は本物と同じ。
- プロセス管理・ステータス・アクセス権・スペース・ゲストの機能の多く・モバイルの画面はありません。
- アプリの設定の「プラグイン → 追加する」の画面はありません。アプリへのプラグインの追加は REST API の
  「アプリにプラグインを追加する」（`POST /k/v1/preview/app/plugins.json`。読み込んでいないプラグインは 404）で行います。
- データはフォルダーの JSON ファイルに保存します（`apps.json`・`records/<アプリ>.json`・`files/`・`plugins/`）。
- レコードの編集画面の保存は、添付ファイルのフィールドを送りません（変えない）。画面からファイルを添付・削除する
  操作はありません（添付は REST API で）。アップロードした一時保管のファイルはメモリに置き、サーバーを止めると消えます
  （本物は、添付しなければ 3 日で消える）。
