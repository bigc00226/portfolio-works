# 制作プロセス デモ — 自主開発（kintone プラグイン）kintone プラグイン「営業日で期限を入れる」（設定画面・祝日の CSV・年末年始）

> 一覧ページ（`/`）と再生ページ（`/watch/kintone-plugin`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/kintone-plugin/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 17 秒です。画面の時刻は 2026/11/13 11:25 から 12:10 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** で、架空の生活雑貨チェーン「みほん生活館」の、店舗から総務への **修繕依頼** アプリに入れる kintone プラグイン「営業日で期限を入れる」を JavaScript で作ります。これまでは総務の担当がカレンダーを見て対応期限を手で数えていて、祝日を数え間違えることがありました。作るものは次のとおりです。

- **レコードの追加・編集の画面**（`js/desktop.js`。スマートフォンの画面も同じファイル）
  - 受付日と緊急度から、**受付日の次の営業日から数えて N 営業日目** を対応期限に入れる（N は緊急度ごと。高 1・中 3・低 5）
  - 対応期限は手で変えられないようにする（`field.disabled`）
- **営業日の計算**（`js/eigyobi.js`）：土日・国民の祝日・会社の休業日を数えない。画面では `<script>` で、テスト（node:test）では `require` で、同じファイルを読む
- **祝日**（`js/holidays.js`）：内閣府「国民の祝日について」の CSV（Shift_JIS）から `npm run holidays`（`scripts/holidays.mjs`）で作る
- **プラグインの設定画面**（`html/config.html`・`js/config.js`）：使うフィールド（受付日・緊急度・対応期限）・緊急度ごとの営業日数・会社の休業日。フィールドの一覧は REST API で読む。設定の値は文字列だけなので、日数は JSON の文字列にして保存
- **パッケージ**：cli-kintone の `plugin keygen`（署名の鍵）・`plugin pack`（`dist/plugin.zip`）・`plugin upload`（読み込み・更新）

実行・画面の確認で 3 つのミスを見つけて直します。
会社・店舗・依頼は **すべて架空** です（実在の会社とは関係ありません）。

**要件と設計（プラグインのテンプレート・祝日の CSV）→ 営業日の計算（日付とタイムゾーン）→ 祝日（内閣府の CSV）→ パッケージとプラグインの設定 → 年末年始（会社の休業日）と動作確認**

## 最初に確認していただきたいこと（本物と再現）

- **本物の kintone（cybozu.com）では動かしていません。** kintone はクラウドのサービスで、契約とログインが必要なためです。
  - **代わりに、自作の kintone-local**（`tools/kintone-local/`）で動かしています。cybozu developer network の公開の仕様をもとに、開発に使う部分（REST API・画面・プラグイン）だけを作ったローカル専用のサーバーです。仕様に合わせたところと違うところは `tools/kintone-local/README.md` に書いています。
  - 動画に関係するところでは、次の動きを仕様のとおりにしています。
    - プラグインのファイル（zip）は署名（RSA・SHA-1）を確かめて読み込み、プラグイン ID は公開鍵から決まる（cli-kintone が表示する ID と、`devtools/add-plugin.mjs` が鍵から計算した ID は同じでした）
    - `kintone.plugin.app.setConfig` の値は文字列だけ。保存した設定と追加したプラグインは、アプリの設定の「アプリを更新」で運用環境に反映される
    - 画面で読み込む順は、プラグインの JavaScript（manifest.json の順）→ アプリの JavaScript。`kintone.$PLUGIN_ID` はそのプラグインの ID
    - 日付フィールドの初期値「今日」・ドロップダウンの初期値・値を変更したときのイベント・`field.disabled`
  - **cli-kintone（@kintone/cli 1.22.6）は本物** を、そのサーバーに向けて実行しています（`plugin keygen`・`plugin pack`・`plugin upload`）。アプリへのプラグインの追加は、本番では「アプリの設定 → プラグイン → 追加する」の画面で行いますが、kintone-local にはその画面がないので、REST API の「アプリにプラグインを追加する」（`POST /k/v1/preview/app/plugins.json`）を呼ぶ開発用のスクリプトで行っています。
- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/kintone-plugin/project/` が完成形です。`cli-kintone plugin init`（JavaScript のテンプレート）で作ったものをもとにしています。動画の途中の状態は `stages.js` が作ります（3 つのミスが残っている最初の版 → 順に直す）。
    - VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です。
    - 入力し終えると、実際に動かしたその段階のファイルと同じになります（再生中に照合しています）。
    - `js/holidays.js` は `npm run holidays` が書いたそのままです（1 回目のゼロで埋めていない版と、直したあとの版）。
  - **ターミナルの出力**：各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/kintone-plugin/capture.js`。色も実際の出力のまま）。実行したのは次のコマンドです。
    - `npm run seed`（開発用のアプリとデータ）・`npm run kintone`（kintone-local。「kintone」タブの出力はそのサーバーのアクセスの記録）
    - `npm run holidays`・`npm test`（node:test）・`npm run lint`（ESLint）
    - `npm run keygen`・`npm run build`・`npm run upload`（cli-kintone）・`npm run add-plugin`
    - cli-kintone が出す時刻だけは、実際に動かした時刻ではなく画面の時刻に置き換えています。node:test は、ターミナルで実行したときと同じ「spec」の形で出しています（記録のときは出力がパイプになり、そのままだと TAP の形になるため）。ESLint の実行では、この PC だけで出る node の警告（ESLint の部品を WebAssembly 版で動かしているため）を出さないようにしています。
  - **kintone の画面の中身**：アプリの設定・プラグインの設定・レコードの追加・一覧の画面は、プラグインを入れた kintone-local の画面をブラウザ（Puppeteer）で開いて操作したものです（`js/site-snapshot.js`）。プラグインの設定画面の中身はプラグインの `html/config.html` と `js/config.js` が作ったもので、対応期限はすべて `js/eigyobi.js` が計算した値です（11/18・11/16・12/30・2027/1/5）。
  - **3 つのミスは、本当に起きた結果** です（直した後の結果も実際の実行結果）。
    1. **対応期限がすべて 1 日早い**
       - ミス：日付のキー（`YYYY-MM-DD`）を `d.toISOString().slice(0, 10)` で作っていた。`toISOString` は UTC の日付なので、日本時間の 0 時は前の日になる。テストの「金曜 11/13 に受付 → 3 営業日目は 11/18」が 11/17、「11/30 → 5 営業日目は 12/07」が 12/06。
       - 修正：`getFullYear`・`getMonth`・`getDate`（その日の日本時間の日付）から作る。
    2. **元日が営業日として数えられる**
       - ミス：内閣府の CSV の日付は `2026/1/1` のように月と日をゼロで埋めていない。`/` を `-` に置きかえただけなので、`js/holidays.js` のキーが `2027-1-1` になり、`2027-01-01` で引けなかった。勤労感謝の日（11/23）は月も日も 2 桁なので、たまたま合っていた（テストは勤労感謝の日が合格・元日が失敗）。
       - 修正：年・月・日に分けて、月と日を 2 桁にそろえる。作り直すと `2025-01-01〜2027-11-23`。
    3. **年末に受け付けた依頼の期限が、会社の休み（12/29〜1/3）になる**
       - ミス：総務から「年末年始も休み」と聞いていたのに、祝日の CSV に入っていると思っていた。国民の祝日に年末年始はない（元日だけ）。受付日 12/25（金）・緊急度 中で、対応期限が 12/30。
       - 修正：プラグインの設定画面に「会社の休業日」（1 行に 1 日か「開始〜終了」）を足し、営業日の計算で数えないようにする。Windows の IME で「〜」を打つと全角のチルダ「～」になるので、「〜」「～」「~」のどれでも受ける。保存の前に書き方を確かめる。manifest.json のバージョンを 2 にして読み込むと、同じプラグイン ID のまま 1 → 2 に更新。設定に `2026-12-29〜2027-01-03` を入れると、12/25 受付の期限は 2027/1/5（12/28 が 1 日目、休み明けの 1/4・1/5）。
  - 使ったもの：Node.js 22（node:test）、@kintone/cli 1.22.6（cli-kintone）、ESLint 9.39.5、@cybozu/eslint-config 25.0.1、Puppeteer（画面の記録）。
- **テンプレートから変えたところ**
  - テンプレートの `eslint.config.mjs` は、@cybozu/eslint-config 25 の `flat/lib` が配列ではなくなっていて、そのままでは `npm run lint` が動きませんでした（`kintoneGlobalConfig is not iterable`）。同じパッケージの `flat/presets` を使う形に書き直しています（画面で動くファイルと node で動くファイルで分ける）。
  - `npm run upload` には `--yes`（確認を出さない）を付けています。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。
  - **kintone の画面の見た目**（アプリの設定・プラグインの一覧・プラグインの設定画面の枠・レコードの画面）は、kintone ヘルプ（jp.kintone.help）の画面写真をもとにした再現です（CSS・アイコンは自作）。ロゴと favicon だけは kintone ヘルプが使っているファイルです（`tools/favicons.js` に取得元）。プラグインの設定画面の部品の見た目は、テンプレートに入っている `51-modern-default.css`（Cybozu・MIT ライセンス）のままです。
  - kintone-local が出すエラーの文面は再現です。
  - 画面のアドレスは kintone-local の `localhost:4796` のまま表示しています（本物の kintone の `〇〇.cybozu.com` ではありません）。`.env` のパスワードは開発用の kintone-local のもの（架空）です。
  - 署名の鍵（`private.ppk`）は記録のたびに作業フォルダーで作り、リポジトリにも動画のファイルにも入れていません（動画ではファイル名だけが見えます）。
  - ターミナルの名前と作業フォルダーのパスは変えています（実際の作業フォルダーを `C:\dev\eigyobi-plugin` と表示）。

## ぼかし（編集でかけたもの）

ありません。パスワードは開発用の kintone-local のもの（架空）です。

## データについて

- 開発用のアプリとデータは `devtools/apps.mjs`・`devtools/seed.mjs`（`npm run seed`）が作った架空のものです。
  - 修繕依頼（アプリ 41）：15 件（2026/10/2〜11/13 の受付）。対応期限は、これまで総務の担当が手で入れていた値です。SHUZEN-7（10/30 受付・緊急度 中）は文化の日（11/3）も数えて 11/04 になっています（正しくは 11/05）。
  - 店舗（本店・駅前店・港北店・緑ヶ丘店・川沿い店）・依頼の内容・依頼先は架空です。
  - ユーザー：Administrator と、架空の総務・店舗の 4 人。
- `data/syukujitsu.csv` は内閣府のホームページの「国民の祝日」の CSV（https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv）を 2026/12/13 に取得したそのままのファイルです（Shift_JIS・1955 年〜2027 年）。動画で使うのは 2025 年からの 54 日分です。

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/kintone-plugin/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件と設計 | VS Code | README（営業日・祝日・設定画面）→ `manifest.json` → `apps.mjs`（受付日・緊急度・対応期限）→ 開発用のアプリとデータ → kintone-local を起動 → `holidays.mjs` → `npm run holidays`（54 日） | |
| 2 営業日の計算 | VS Code | `eigyobi.js`（画面とテストで同じファイル）→ テスト 2 件が失敗（11/17・12/06）→ `toKey` を直す → 合格 | **toISOString（UTC の日付）** → 日本時間の年月日 |
| 3 祝日 | VS Code | 祝日のテストを足す → 元日だけ失敗 → `holidays.js` のキーが `2027-1-1` → `holidays.mjs` を直して作り直す → 4 件合格 | **CSV の月日をそのまま** → 2 桁にそろえる |
| 4 パッケージと設定 | VS Code → Chrome | 署名の鍵（`.gitignore`）→ build → upload → アプリに追加 → `config.js`（日数は JSON）→ アプリの設定 → プラグインの設定画面（高 1・中 3・低 5）→ アプリを更新 → 依頼を入れる（中 11/18 → 高 11/16）→ 12/25 受付の期限が 12/30 | |
| 5 年末年始と動作確認 | VS Code → Chrome | `holidays.js` に年末年始はない → `closedDays` とテスト（5 件合格）→ `desktop.js`・設定画面の欄・`config.js`・バージョン 2 → lint → build → upload（1 → 2）→ 設定に休業日 → アプリを更新 → 12/25 受付は 2027/1/5 → 一覧（SHUZEN-16・SHUZEN-7） | **年末年始は祝日ではない** → 会社の休業日を設定で |

チャプター：0:00 オープニング／0:05 要件と設計（プラグインのテンプレート・祝日の CSV）／0:50 営業日の計算（日付とタイムゾーン）／1:34 祝日（内閣府の CSV）／2:23 パッケージとプラグインの設定／3:51 年末年始（会社の休業日）と動作確認

## 参考にした資料

- kintone プラグイン開発手順（作成手順と kintone への追加方法）：https://cybozu.dev/ja/kintone/tips/development/plugins/development-plugin/development-kintone-plugin/
- プラグインの設定を保存する（`kintone.plugin.app.setConfig`：キーは ASCII 互換文字、値は文字列）：https://cybozu.dev/ja/kintone/docs/js-api/plugins/set-config/
- プラグインの設定を取得する（`kintone.plugin.app.getConfig`）：https://cybozu.dev/ja/kintone/docs/js-api/plugins/get-config/
- アプリにプラグインを追加する（`POST /k/v1/preview/app/plugins.json`）：https://cybozu.dev/ja/kintone/docs/rest-api/apps/settings/add-app-plugins/
- プラグインを読み込む・更新する（cli-kintone の upload が使う API）：https://cybozu.dev/ja/kintone/docs/rest-api/plugins/add-plugin/・https://cybozu.dev/ja/kintone/docs/rest-api/plugins/update-plugin/
- レコードの追加・編集の画面のイベント（値を変更したとき・`field.disabled`）：https://cybozu.dev/ja/kintone/docs/js-api/events/event-object-actions/
- cli-kintone（`plugin init`・`plugin keygen`・`plugin pack`・`plugin upload`）：https://cli.kintone.dev/guide/commands/plugin-init ほか
- @cybozu/eslint-config：https://github.com/cybozu/eslint-config
- 内閣府「国民の祝日について」（祝日の CSV）：https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html
- kintone の画面（見た目の参考）・ロゴと favicon：https://jp.kintone.help/k/ja/

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
