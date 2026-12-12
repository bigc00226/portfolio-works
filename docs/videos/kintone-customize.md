# 制作プロセス デモ — 自主開発（kintone の業務アプリのカスタマイズ）kintone の JavaScript カスタマイズ（見積明細の計算・税率ごとの消費税・取引先の自動入力・受注予定日のチェック）

> 一覧ページ（`/`）と再生ページ（`/watch/kintone-customize`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/kintone-customize/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 6 分 51 秒です。画面の時刻は 2026/11/09 11:30 から 12:10 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** で、架空の生活雑貨チェーン「みほん生活館」の法人営業が使う kintone の **案件管理アプリ** に、見積の入力を助ける **JavaScript カスタマイズ** を TypeScript で作ります。作るものは次のとおりです。

- **型**：`@kintone/dts-gen` で、アプリのフィールドから TypeScript の型（`src/types/anken.d.ts`）を作る
- **見積明細の計算**（`src/calc.ts`）：見積明細（テーブル）の単価 × 数量 → 金額、小計・税率ごとの消費税・合計。入力中の画面と見積書の PDF で同じ関数を使えるように、画面から切り離す
- **画面**（`src/desktop.ts`）
  - 追加・編集の画面で、単価・数量・税率・行の追加と削除のたびに計算し直す。計算した値と取引先名・支払条件は手で変えられないようにする
  - 取引先コードを入れると、取引先マスタのアプリ（REST API）から取引先名と支払条件を入れる（ルックアップと違い「取得」を押さなくてよい）
  - 保存のとき、受注予定日が過去ならフィールドにエラーを出して保存しない
- **ビルドと反映**：esbuild で 1 つのファイル（`dist/desktop.js`）にまとめ、cli-kintone の `customize apply` でアプリに適用
- **テスト**：vitest（経理からもらった見積書の見本・日付）

テスト・画面で 3 つのミスを見つけて直します。
会社・取引先・案件は **すべて架空** です（実在の会社とは関係ありません）。

**要件と設計（TypeScript・型の生成）→ 見積明細の計算と消費税 → 取引先の自動入力 → 受注予定日のチェック → 動作確認（一覧）**

## 最初に確認していただきたいこと（本物と再現）

- **本物の kintone（cybozu.com）では動かしていません。** kintone はクラウドのサービスで、契約とログインが必要なためです。
  - **代わりに、自作の kintone-local**（`tools/kintone-local/`）で動かしています。cybozu developer network の公開の仕様をもとに、開発に使う部分（REST API・画面の JavaScript API・カスタマイズの適用・プラグイン）だけを作ったローカル専用のサーバーです。仕様に合わせたところと違うところは `tools/kintone-local/README.md` に書いています。
  - 動画に関係するところでは、次の動きを仕様のとおりにしています。
    - 値を変更したときのイベント（`app.record.edit.change.*` など）は Promise に対応しておらず、ハンドラーが Promise を返すと無視する（表示・保存のイベントは対応している）
    - `kintone.app.record.get()` / `set()` はイベントハンドラーの中では使えない（ハンドラーを抜けたあとなら使える）
    - 保存のイベントでフィールドの `error` を設定すると、そのフィールドにエラーを出して保存しない
    - 計算した値などを手で変えられないようにするのは、表示のイベントでフィールドの `disabled` を設定する
    - 数値フィールドの値は文字列、日付は `YYYY-MM-DD` の文字列
    - カスタマイズの適用は、プレビュー環境に設定 → 運用環境に反映（`/k/v1/preview/app/customize.json` → `/k/v1/preview/app/deploy.json`）
  - **公式のツールは本物** を、そのサーバーに向けて実行しています：`@kintone/cli`（cli-kintone）1.22.6 の `customize apply`、`@kintone/dts-gen` 10.0.0。
- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/kintone-customize/project/` が完成形です。動画の途中の状態は `stages.js` が作ります（3 つのミスが残っている最初の版 → 順に直す）。
    - VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です。
    - 入力し終えると、実際に動かしたその段階のファイルと同じになります（再生中に照合しています）。
  - **ターミナルの出力**：各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/kintone-customize/capture.js`）。実行したのは次のコマンドです。
    - `npm run seed`（開発用のアプリとデータ）・`npm run kintone`（kintone-local の起動。「kintone」タブの出力はそのサーバーのアクセスの記録）
    - `npm run typegen`（dts-gen。画面に出る `anken.d.ts` はそのとき作られたファイル）
    - `npm test`（vitest）・`npm run deploy`（esbuild でビルド → cli-kintone の `customize apply`）
    - cli-kintone のログの時刻と vitest の開始時刻だけは、実際に動かした時刻ではなく画面の時刻に置き換えています。
  - **kintone の画面の中身**：画面（一覧・追加・編集・詳細）は、そのとき適用したカスタマイズ（`dist/desktop.js`）を kintone-local の画面で実際に動かし、ブラウザ（Puppeteer）で入力して保存したものです（`js/site-snapshot.js`）。金額・消費税・合計・取引先名・エラーは、すべてコードが計算・表示したものです。
  - **3 つのミスは、本当に起きた結果** です（直した後の結果も実際の実行結果）。
    1. **消費税が見本より 1 円少ない**
       - ミス：消費税を明細ごとに 1 円未満を切り捨ててから足していた。経理からもらった見積書の見本（10% と 8% の軽減税率が混ざった見積）をテストにすると、8% の消費税が **730 円のはずが 729 円**（水 3,174 円 × 8% = 253.92 → 253、コーヒー豆 5,960 円 × 8% = 476.8 → 476）。
       - 修正：インボイス（適格請求書）では、端数処理は 1 枚の請求書につき **税率ごとに 1 回**。税率ごとに対象の金額を合計してから、1 回だけ切り捨てる（8% の対象 9,134 円 → 730 円）。4 件のテストがすべて合格。画面でもコーヒー豆を 3 袋にすると、8% の対象 12,114 円 → 消費税 969 円、合計 126,889 円。
    2. **取引先コードを入れても、取引先名が入らない**
       - ミス：値を変更したときのイベントのハンドラーを `async` にして、REST API で取引先マスタを読んでから `event.record` に入れ、`return event` していた。`async` の関数は Promise を返し、このイベントは Promise に対応していないので、何も入らない（エラーも出ない）。kintone-local のログでは、取引先マスタの読み出し（`GET /k/v1/records.json`）は 200。
       - 修正：ハンドラーはすぐに `event` を返し、取引先マスタを読んだあと（ハンドラーを抜けたあと）で `kintone.app.record.get()` / `set()` で入れる。取引先名「港南ロジ株式会社」と支払条件が入るようになった。
    3. **今日の受注予定日が「過去」になる**
       - ミス：受注予定日を `new Date(date) < new Date()` で比べていた。`new Date('2026-11-09')` は UTC の 0 時（日本時間の 9 時）なので、正午に今日の日付を入れると「過去の日付は入れられません」で保存できない。
       - 修正：日付は `YYYY-MM-DD` の文字列のまま、日本時間の今日の日付（`Intl.DateTimeFormat` の `Asia/Tokyo`）と文字列で比べる（`src/date.ts`。日本時間の朝 7 時半＝UTC では前の日でも「今日」になることをテスト）。保存できて ANKEN-16 になった。
  - 使ったもの：Node.js 22、TypeScript 6.0.3、esbuild 0.28.2、vitest 5.1.2、@kintone/cli 1.22.6、@kintone/dts-gen 10.0.0、Puppeteer（画面の記録）。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。
  - **kintone の画面の見た目** は、kintone ヘルプ（jp.kintone.help）の画面写真をもとにした再現です（CSS・アイコンは自作）。ロゴと favicon だけは kintone ヘルプが使っているファイルです（`tools/favicons.js` に取得元）。
  - エラーの文面（「過去の日付は入れられません」）はこのカスタマイズのものです。kintone-local が出すエラーの文面は、ドキュメントに載っているもの以外は再現です。
  - 画面のアドレスは kintone-local の `localhost:4796` のまま表示しています（本物の kintone の `〇〇.cybozu.com` ではありません）。
  - ターミナルの名前と作業フォルダーのパスは変えています（実際の作業フォルダーを `C:\dev\anken-customize` と表示）。

## ぼかし（編集でかけたもの）

ありません。ログインの情報は開発用の kintone-local のもの（`.env` の `dev-only-pass`）で、本物のアカウントではありません。

## データについて

- 開発用のアプリとデータは `devtools/apps.mjs`・`devtools/seed.mjs`（`npm run seed`）が作った架空のものです。
  - 取引先マスタ（アプリ 11）：18 件（取引先コード `C-1001` から）。会社名・支払条件は架空です。
  - 案件管理（アプリ 12）：15 件（ANKEN-1〜15）。ANKEN-15「本社 3 階 会議室の備品」が経理の見本と同じ見積（チェア 12,800 円 × 7・マット 1,980 円 × 7 が 10%、水 1,058 円 × 3・コーヒー豆 2,980 円 × 2 が 8%）。
  - ユーザー：Administrator と、架空の営業 3 人。
- 動画の中で 1 件（ANKEN-16「本社 2 階 執務室の照明」）を追加し、ANKEN-15 のコーヒー豆を 3 袋に変えます。

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/kintone-customize/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件と設計 | VS Code | README（要件）→ `apps.mjs`（フィールド・見積明細のテーブル）→ 開発用のアプリとデータ → kintone-local を起動 → dts-gen で型 → `calc.ts` | |
| 2 見積明細の計算と消費税 | VS Code → Chrome | 経理の見本をテストに → 8% の消費税が 729 円 → 税率ごとに 1 回だけ切り捨て → 4 件合格 → ビルドと適用 → 一覧 → ANKEN-15 を編集（コーヒー豆を 3 袋に）→ 保存 | **明細ごとの端数処理** → 税率ごとに 1 回 |
| 3 取引先の自動入力 | Chrome → VS Code | 新しい案件に取引先コード → 取引先名が空のまま → ログでは 200 → ハンドラーはすぐ返し、あとで `record.get / set` → 適用 | **変更のイベントで async** → 読んだあとで set |
| 4 受注予定日のチェック | Chrome → VS Code | 取引先名が入る → 今日の日付で保存 →「過去の日付は入れられません」→ `date.ts` とテスト → 6 件合格 → 適用 → 保存できて ANKEN-16 | **`new Date('YYYY-MM-DD')` は UTC** → 日本時間の今日と文字列で比べる |
| 5 動作確認（一覧） | Chrome → VS Code | 案件一覧（ANKEN-16・15）→ kintone-local のログ（保存の `POST /k/v1/record.json`） | |

チャプター：0:00 オープニング／0:05 要件と設計（TypeScript・型の生成）／0:47 見積明細の計算と消費税／2:50 取引先の自動入力／4:13 受注予定日のチェック／6:38 動作確認（一覧）

## 参考にした資料

- イベントオブジェクトで行える操作の一覧（値を変更したときのイベントは Promise に対応していない）：https://cybozu.dev/ja/kintone/docs/js-api/events/event-object-actions/
- レコードの値を設定する（`kintone.app.record.set` はイベントハンドラーの中では使えない）：https://cybozu.dev/ja/kintone/docs/js-api/record/set-record-value/
- アプリの JavaScript / CSS カスタマイズの設定を変更する（プレビュー環境）・アプリの設定を運用環境へ反映する：https://cybozu.dev/ja/kintone/docs/rest-api/apps/settings/update-customization/
- cli-kintone（`customize apply`）：https://cybozu.dev/ja/kintone/docs/overview/cli-kintone/ 、https://github.com/kintone/cli-kintone
- dts-gen：https://github.com/kintone/js-sdk/tree/main/packages/dts-gen
- 適格請求書の端数処理（1 つの適格請求書につき、税率ごとに 1 回）：国税庁「消費税の仕入税額控除制度における適格請求書等保存方式に関する Q&A」
- kintone の画面（見た目の参考）・ロゴと favicon：https://jp.kintone.help/k/ja/

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
