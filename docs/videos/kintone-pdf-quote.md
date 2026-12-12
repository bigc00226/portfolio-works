# 制作プロセス デモ — 自主開発（kintone の業務アプリのカスタマイズ）kintone の見積書 PDF（pdf-lib・日本語フォントの埋め込み・添付ファイル・改ページ）

> 一覧ページ（`/`）と再生ページ（`/watch/kintone-pdf-quote`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/kintone-pdf-quote/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 6 分 59 秒です。画面の時刻は 2026/11/14 08:30 から 09:07 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** で、「kintone の JavaScript カスタマイズ」の動画で作った案件管理アプリ（架空の生活雑貨チェーン「みほん生活館」の法人営業）のカスタマイズに、**見積書の PDF** を足します。作るものは次のとおりです。

- **ボタン**（`src/desktop.ts`）：レコードの詳細画面のヘッダーメニューの「見積書を作る」。押したらすぐ新しいタブを開き（ポップアップのブロックよけ）、PDF を作ってアップロードし、レコードの「見積書」（添付ファイル）に入れて、そのタブで PDF を開く
- **PDF**（`src/pdf.ts`）：pdf-lib でブラウザーの中で作る。A4 縦で、宛名・件名・見積金額、見積番号と会社、明細の表（8% の行に ※）、小計・税率ごとの消費税・合計、支払条件と備考。金額は画面と同じ計算の関数（`calc.ts`）
- **日本語のフォント**（`src/font.ts`）：PDF の標準フォントは日本語を持たないので、Noto Sans JP（OFL 1.1）を埋め込む。5.7 MB のフォントは jsDelivr から版を決めて読み、SRI（`integrity`）のハッシュで中身を確かめる。埋め込むのは使った文字だけ（サブセット）
- **添付**（`src/files.ts`）：ファイルのアップロード（`POST /k/v1/file.json`。`kintone.api` はファイルを送れないので `fetch` で、CSRF トークンと `X-Requested-With` をつける）→ レコードの更新（`PUT /k/v1/record.json`。リビジョンつき）
- **テスト**：vitest（PDF のページ数・題・大きさ、埋め込んだフォント、改ページ）

テストと画面（Chrome の PDF ビューアー）で 3 つのミスを見つけて直します。
会社・取引先・案件は **すべて架空** です（実在の会社とは関係ありません）。

**要件と設計（pdf-lib・日本語のフォント）→ 文字が消える PDF（フォントのサブセット）→ 前の見積書が消える（添付ファイルの更新）→ 明細が多い見積（改ページ）**

## 最初に確認していただきたいこと（本物と再現）

- **本物の kintone（cybozu.com）では動かしていません。** kintone はクラウドのサービスで、契約とログインが必要なためです。
  - **代わりに、自作の kintone-local**（`tools/kintone-local/`）で動かしています。cybozu developer network の公開の仕様をもとに、開発に使う部分（REST API・画面の JavaScript API・カスタマイズの適用）だけを作ったローカル専用のサーバーです。仕様に合わせたところと違うところは `tools/kintone-local/README.md` に書いています。
  - 動画に関係するところでは、次の動きを仕様のとおりにしています。
    - ファイルのアップロード（`POST /k/v1/file.json`、multipart の `file`）で得たファイルキーは一時保管のもの。レコードに入れて初めて添付される
    - 添付ファイルのフィールドは、レコードの更新で **値の配列ごと置き換わる**（入れなかったファイルは消える）
    - **レコードの取得で得たファイルキーはダウンロード専用**。更新に使うと添付されない（kintone-local はエラーにします。その文面は再現）
    - ヘッダーメニューの要素（`kintone.app.record.getHeaderMenuSpaceElement`）・CSRF トークン（`kintone.getRequestToken`）
  - **公式のツールは本物** を、そのサーバーに向けて実行しています：`@kintone/cli`（cli-kintone）1.22.6 の `customize apply`。
- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/kintone-pdf-quote/project/` が完成形です。動画の途中の状態は `stages.js` が作ります（3 つのミスが残っている最初の版 → 順に直す）。
    - VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です。
    - 入力し終えると、実際に動かしたその段階のファイルと同じになります（再生中に照合しています）。
  - **ターミナルの出力**：各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/kintone-pdf-quote/capture.js`）。実行したのは次のコマンドです。
    - `npm run seed`（開発用のアプリとデータ）・`npm run kintone`（kintone-local の起動。「kintone」タブの出力はそのサーバーのアクセスの記録）
    - `npm test`（vitest）・`npm run deploy`（esbuild でビルド → cli-kintone の `customize apply`）
    - cli-kintone のログの時刻と vitest の開始時刻だけは、実際に動かした時刻ではなく画面の時刻に置き換えています。
  - **kintone の画面の中身**：一覧と詳細の画面は、そのとき適用したカスタマイズ（`dist/desktop.js`）を kintone-local の画面で実際に動かし、ブラウザ（Puppeteer で動かした Chrome）で「見積書を作る」を押したものです（`js/site-snapshot.js`）。添付ファイルの欄は、そのあとのレコードのそのままです。
  - **PDF のタブ**：「見積書を作る」でコードが作り、そのとき開いたタブの **Chrome の PDF ビューアーの画面** です（`assets/pdf/*.webp`）。PDF はブラウザーの中で pdf-lib が作ったもので、フォントもそのとき jsDelivr から読んだものです。
    - 「ページに合わせる」と 2 ページ目の画面は、同じ PDF（kintone-local に添付されたファイル）を `#view=Fit`・`#page=2` で開き直して撮ったものです。
  - **3 つのミスは、本当に起きた結果** です（直した後の結果も実際の実行結果）。
    1. **Chrome で開くと、文字のほとんどが消えている**
       - ミス：テストは PDF のページ数と題（見積番号）だけを見ていて、合格していた。Chrome の PDF ビューアーで開くと「御見積書」の「御・見・書」、宛名、金額の数字などが消え、残ったのは一部の字だけ。
       - 原因：埋め込んだフォント（使った文字だけのサブセット）が壊れていた。@pdf-lib/fontkit 1.1.1 のサブセットは、グリフ（字の形）のデータを詰めて並べ、合わせて 64 KB 未満なら `loca`（グリフの位置の表）を **短い形式（位置 ÷ 2）** で書く。Noto Sans JP には長さが奇数のグリフがあり、そのあとのグリフの位置がずれる。
       - 修正：PDF に埋め込んだフォントを取り出してグリフを全部読むテストを足すと、**63 個読めない** で失敗。fontkit のサブセットに **いつも長い形式（位置そのまま）** で書かせる（`fontkitLongLoca`）と、8 件とも合格。Chrome でも全部の文字が出た（8% の行に ※、税率ごとの消費税 10,346 円・730 円、合計 123,670 円）。
    2. **前に作った見積書が消える**
       - ミス：レコードの更新で、見積書のフィールドに今日の PDF だけ（`[{ fileKey }]`）を入れていた。添付ファイルのフィールドは値の配列で丸ごと置き換わるので、ANKEN-14 についていた 10/30 の見積書（お客様に出した版）が消えた。
       - 前の見積書を残すには、今のファイルも配列に入れる必要があるが、レコードの取得で得たファイルキーはダウンロード専用で、そのままでは更新に使えない（cybozu developer network「ファイルをアップロードする」「フィールドの形式」）。
       - 修正：残すファイルはダウンロード（`GET /k/v1/file.json?fileKey=`）してアップロードし直す（`keepFiles`）。同じ名前のファイル（同じ日に作り直した見積書）だけは新しいほうに入れ替える。ANKEN-13 で、10/28 の見積書が残って今日の見積書が増えた（kintone-local のログでは、今日の PDF のアップロード → 10/28 の見積書のダウンロードとアップロード → レコードの更新）。
    3. **明細が 32 行の見積で、表がページの下にはみ出す**
       - ミス：明細の表を 1 ページに描いていた。本社移転のオフィス家具一式（ANKEN-16、明細 32 行）では、表がページの下にはみ出して途中で切れ、小計・消費税・合計がない（1 / 1 ページ）。
       - 修正：明細をページに分ける（`paginate`：1 ページ目は宛名の下に 26 行、2 ページ目からは 37 行。合計の欄が入らなければ、合計だけ次のページへ）。ページごとに表の見出しをくり返し、合計の欄は最後のページ、下にページ番号。テスト（32 行は 26 行 + 6 行の 2 ページ、表は入るが合計の欄が入らない 24 行は合計だけ 2 ページ目）を足して 9 件とも合格。作り直すと 2 ページになり、同じ日の見積書は新しいほうに入れ替わった。
  - 使ったもの：Node.js 22、TypeScript 6.0.3、esbuild 0.28.2、vitest 5.1.2、pdf-lib 1.17.1、@pdf-lib/fontkit 1.1.1、@kintone/cli 1.22.6、Noto Sans JP（`@expo-google-fonts/noto-sans-jp` 0.4.4 の `NotoSansJP_400Regular.ttf`）、Puppeteer（画面の記録）。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。Chrome の PDF ビューアーの部分だけは、そのときの Chrome の画面の画像です。
  - **kintone の画面の見た目** は、kintone ヘルプ（jp.kintone.help）の画面写真をもとにした再現です（CSS・アイコンは自作）。ロゴと favicon だけは kintone ヘルプが使っているファイルです（`tools/favicons.js` に取得元）。
  - kintone-local が出すエラーの文面は再現です。エラーの形（`id`・`code`・`message`・`errors`）は本物と同じにしています。
  - 画面のアドレスは kintone-local の `localhost:4796` のまま表示しています（本物の kintone の `〇〇.cybozu.com` ではありません）。PDF のタブのアドレスは、そのときの `blob:` の URL です。
  - ターミナルの名前と作業フォルダーのパスは変えています（実際の作業フォルダーを `C:\dev\anken-customize` と表示）。

## ぼかし（編集でかけたもの）

ありません。ログインの情報は開発用の kintone-local のもの（`.env` の `dev-only-pass`）で、本物のアカウントではありません。

## データについて

- 開発用のアプリとデータは `devtools/apps.mjs`・`devtools/seed.mjs`（`npm run seed`）が作った架空のものです。
  - 取引先マスタ（アプリ 11）：18 件。案件管理（アプリ 12）：16 件（ANKEN-1〜16）。
  - ANKEN-15「本社 3 階 会議室の備品」は経理の見本と同じ見積（10% と 8% が混ざる）。
  - ANKEN-13・14 には、前に作った見積書（10/28・10/30。英語だけの 1 ページの PDF で、seed が作ったもの）がついています。
  - ANKEN-16「本社移転（オフィス家具一式）」は明細 32 行（すべて 10%）と備考 2 行。
  - 会社の名前・住所・電話番号（みほん生活館株式会社、〒000-0000 みほん市中央 1-2-3、TEL 00-0000-0000）は架空です。
- 動画の中で、ANKEN-15・14・13・16 の見積書を作ります（ANKEN-15 と 16 は 2 回）。

## 録画の手順

1. `npm run dev` で一覧ページを開き、この動画を再生します（または `public/videos/kintone-pdf-quote/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件と設計 | VS Code | README（見積書の PDF）→ `pdf.ts`（A4・サブセットで埋め込み）→ `font.ts`（jsDelivr・SRI）→ `desktop.ts`（ボタン・アップロード・更新）→ `files.ts`（CSRF トークン）→ 開発用のデータ → kintone-local を起動 → テスト 7 件合格 → ビルドと適用 | |
| 2 文字が消える PDF | Chrome → VS Code | ANKEN-15 で「見積書を作る」→ PDF のほとんどの文字が消えている → グリフを全部読むテスト → 63 個読めない → fontkit に長い形式の `loca` で書かせる → 8 件合格 → 適用 → 全部の文字が出る | **fontkit のサブセットの短い `loca`** → いつも長い形式 |
| 3 前の見積書が消える | Chrome → VS Code | ANKEN-14（10/30 の見積書つき）で作る → 今日の版だけになった → ログでは更新に新しいファイルだけ → `keepFiles`（ダウンロードしてアップロードし直す）→ 適用 → ANKEN-13 で 10/28 の版が残る → ログ（GET → POST → PUT） | **添付ファイルは丸ごと置き換わる・取得したファイルキーはダウンロード用** → 送り直す |
| 4 明細が多い見積 | Chrome → VS Code | ANKEN-16（明細 32 行）で作る → ページに合わせると表がはみ出して合計がない → `paginate` とページごとの表の見出し・ページ番号 → テスト（9 件合格）→ 適用 → 2 ページ（1 / 2・2 / 2 に合計）→ 見積書は 1 つ（同じ日の版は入れ替え） | **1 ページに全部描く** → ページに分ける |

チャプター：0:00 オープニング／0:05 要件と設計（pdf-lib・日本語のフォント）／0:56 文字が消える PDF（フォントのサブセット）／3:15 前の見積書が消える（添付ファイルの更新）／4:46 明細が多い見積（改ページ）

## 参考にした資料

- ファイルをアップロードする（`POST /k/v1/file.json`。一時保管のファイルは添付しなければ 3 日で消える。レコードを取得する API で得たファイルキーはアップロードに使えない）：https://cybozu.dev/ja/kintone/docs/rest-api/files/upload-file/
- フィールドの形式（添付ファイル：取得時のファイルキーはダウンロードにのみ使える。更新は `[{ "fileKey": … }]`）：https://cybozu.dev/ja/kintone/docs/overview/field-types/
- ファイルをダウンロードする（`GET /k/v1/file.json`）：https://cybozu.dev/ja/kintone/docs/rest-api/files/download-file/
- レコード詳細画面のヘッダーメニューの空白部分の要素を取得する：https://cybozu.dev/ja/kintone/docs/js-api/record/get-record-header-menu-element/
- CSRF トークンを取得する（`kintone.getRequestToken`）：https://cybozu.dev/ja/kintone/docs/js-api/api/get-csrf-token/
- pdf-lib（フォントの埋め込み・`registerFontkit`・`subset`）：https://pdf-lib.js.org/ 、https://github.com/Hopding/pdf-lib
- @pdf-lib/fontkit（サブセットの `loca` の形式は、`node_modules` のソースで確かめた）：https://github.com/Hopding/fontkit
- TrueType の `loca`（短い形式は位置 ÷ 2）：https://learn.microsoft.com/typography/opentype/spec/loca
- Noto Sans JP（SIL Open Font License 1.1）：https://fonts.google.com/noto/specimen/Noto+Sans+JP 、jsDelivr の `@expo-google-fonts/noto-sans-jp@0.4.4`
- サブリソース完全性（SRI・`fetch` の `integrity`）：https://developer.mozilla.org/docs/Web/Security/Subresource_Integrity
- kintone の画面（見た目の参考）・ロゴと favicon：https://jp.kintone.help/k/ja/

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。
