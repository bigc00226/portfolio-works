# モバイルアプリ開発プロセス デモ — ほけん訪問ノート（保険代理店の営業支援アプリ・必要保障額の試算・保険年齢・電子署名）

> 一覧ページ（`/`）と再生ページ（`/watch/app-insurance-visit`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/app-insurance-visit/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 39 秒です（制作工程の一部を収録）。

**自主開発**のプロジェクトです（実在の依頼主・保険代理店・保険会社・サイトはありません）。保険代理店の営業担当者が、お客さまの家で
必要保障額の試算・見積もり・申込内容の確認・手書きの署名・確認書の PDF までを 1 台のスマホで行うアプリを作る工程の一部です。
保険会社「みほん生命」・料率表・必要保障額のパラメーター・お客さま（見本 正一 様ほか 3 人）・訪問の記録は**すべて架空**です。
試算は簡易なもので、正確さはうたっていません（遺族年金・教育費は架空の目安の数字）。
アプリ名「ほけん訪問ノート」・保険会社名「みほん生命」は、同じ名前のアプリ・会社が見つからないことを Web 検索で確かめてから使っています。
お客さまの名前は「見本」「試験」「架空」のような見本用の名前です。

画面の日付は 2026/11/02（月）18:00〜（途中でカット）。

## 最初に確認していただきたいこと（本物と再現）

| 画面 | 本物 / 再現 | 内容 |
| --- | --- | --- |
| コード（VS Code） | **本物** | 実際に書いて動かしたプロジェクト（作業フォルダ `C:/Users/Administrator/Documents/movie-work/app-insurance-visit/hoken-visit`、動画では `C:\dev\hoken-visit`）。Ionic 9・Angular 22（スタンドアロン・シグナル）・Capacitor 8 のアプリ：保険年齢（`insurance-age.ts`）・必要保障額（`needs.ts`）・料率表と保険料（`rates.ts`・`premium.ts`）・手書きの署名（`signature-pad.ts`）・確認書の PDF（`pdf.ts`・`font-subset.ts`）・端末への保存（`store.ts`）と 5 つの画面。動画で入力したあとの内容は、再生のたびにプロジェクトのファイルと 1 文字ずつ照合しています（`npm run verify` が報告）。修正前の版（月の数だけで数える保険年齢・小数のまま掛ける保険料・`ctx.scale(dpr)` のない署名）も、実際に動かした版です |
| ターミナル：`npm test`（Vitest）・`npm start`（ng serve）・`git` | **本物** | 実行したときの出力そのまま（`js/outputs.js`）。テストの失敗（`expected 38 to be 37`、`expected 8150 to be 8151`）、ng serve のビルドと、署名のコードを保存したときの再ビルド・`Page reload sent to client(s).` は実際の出力。置き換えたのはパス（作業フォルダ → `C:\dev\hoken-visit`）と、出力の中の時刻（ビルドの時刻・Vitest の `Start at`）を動画の時計に合わせたことだけ。`node -p "3900 * 2.09"`（`8150.999999999999`）と `node -p "3900 * 209 / 100"`（`8151`）は Node 22 で実行した結果を台本に書いたもの |
| アプリの画面（エミュレーターの中） | **本物** | プロジェクトのアプリ（Web ビルド・`ng serve`）をヘッドレス Chrome で Pixel 8 の大きさと密度（412 × 859 CSS ピクセル・devicePixelRatio 2.625・Android の UA → Ionic の md モード）で開き、実際にタップして取り込んだ画面（`js/app-snapshot.js`、`tools/snapshots/app-insurance-visit/capture.mjs`）。Ionic の部品は Shadow DOM の中に描かれるため、Shadow DOM ごと（宣言的 Shadow DOM・各部品のスタイルシート）取り込む `shadow-capture.cjs` を作りました。必要保障額（3,879.6 万円 → 提案 3,900 万円、私立で 4,300 万円）・保険年齢 37 歳（満 37 歳 6 か月）・月 8,151 円・保存した PDF の大きさ・訪問の記録の「申込」はアプリの計算どおり |
| 署名 | **本物**（線が出ていく動きは再現） | 署名の線は、取り込みのときにアプリの canvas へ実際のポインターイベント（マウス）で書いたもの。修正前の版では本当に線が 1/2.625 に縮んで左上に出ました（取り込んだ画面の canvas はその画素の PNG）。動画の中でポインターの下に線が出ていく様子は、記録した同じ座標をアプリと同じ描き方（修正前は `scale` なし・修正後は `scale(2.625)`）で描き直したもので、書き終わったあとの画面はアプリから取り込んだもの |
| 確認書の PDF（Chrome） | **本物** | アプリが作って @capacitor/filesystem（Web の実装は IndexedDB）に保存した PDF（`assets/pdf/kakunin-c1-2026-11-02.pdf`）を、Chrome の PDF ビューアーで開いた画面を撮影したもの（`assets/pdf/kakunin-c1-2026-11-02.webp`）。端末から PC へ移す操作は出していません（取り込みのスクリプトが IndexedDB から取り出し） |
| アプリの「今日」 | 開発用に合わせたもの | 取り込みのブラウザーの時計（`Date`）を動画の日時（2026-11-02 18:56〜）に合わせています。申込日・契約日（翌月 1 日）・満年齢・PDF の署名日時はその日付で計算した値 |
| エミュレーターの枠・Android のステータスバーとナビゲーション | 再現 | Capacitor のネイティブのシェル（Android / iOS のビルド・端末・エミュレーター）は動かしていません。動いているのは Web ビルドで、Capacitor のプラグイン（Preferences・Filesystem・Share）は Web の実装（localStorage・IndexedDB・Web Share API）です。動画の字幕でもそう表示しています |
| Windows・VS Code・Chrome の枠、時計 | 再現 | ほかの動画と同じ |

- 使ったもの（作業フォルダの中だけに npm でインストール。このリポジトリの `package.json` には足していません）：Node.js 22.23.3・npm 10.9.9、Angular 22.3.0（`@angular/cli`・`@angular/build` の Vite / esbuild の開発サーバー・Vitest のテストランナー）、Ionic 9.0.14（`@ionic/angular`・`@ionic/core`）・ionicons 8.1.1・`@ionic/angular-toolkit` 13.0.0、Capacitor 8.6.3（`@capacitor/core`・`@capacitor/cli`）・`@capacitor/preferences` 8.0.1・`@capacitor/filesystem` 8.1.5・`@capacitor/share` 8.0.3、pdf-lib 1.17.1・`@pdf-lib/fontkit` 1.1.1・harfbuzzjs 1.6.4（`harfbuzz-subset.wasm`）、Vitest 5.1.2・happy-dom 21.0.4、TypeScript 6.0.3。ネイティブのバイナリを含むのは esbuild / rollup（Angular のビルド）だけで、作業フォルダの `node_modules` の中です。開発サーバーはポート 4790、PDF の撮影用の配信は 4791（取り込みが終わると止めています）。
- テストは最初 jsdom で Vitest のワーカーが時間切れになったため（この PC は CPU が混んでいる）、happy-dom にして `isolate: false` で実行しています（`angular.json`）。
- 日本語のフォント：BIZ UDPGothic Regular（SIL Open Font License 1.1、`public/fonts/`）。PDF には確認書で使う文字だけにして埋め込みます。subset-font は Node.js 用（WebAssembly を fs で読む）のため、アプリの中では同じ harfbuzzjs の `harfbuzz-subset.wasm` を `font-subset.ts` から呼んでいます。
- ライセンス：Angular・Ionic・ionicons・Capacitor・pdf-lib・fontkit・harfbuzzjs・Vitest・happy-dom は MIT、TypeScript は Apache-2.0、BIZ UDPGothic は OFL-1.1。モデル・データセットは使っていません。
- git のコミットの作者は `dev`（`dev@example.invalid`）で、日時は動画の日に合わせています（取り込み用の作業リポジトリ）。

## 計算のルール（架空・簡易）

- 必要保障額 ＝ 遺族の生活費（末子が 22 歳になるまで生活費の 70%、その後 配偶者が 65 歳になるまで 50%）＋ 教育費（年額の目安：3〜5 歳 30 万・6〜11 歳 40 万・12〜14 歳 55 万・15〜17 歳 60 万・大学 公立 110 万 / 私立 160 万）＋ 住居費（賃貸は家賃 × 末子が 22 歳になるまで、持ち家は団信で完済として 0）− 遺族年金（基礎 85 万＋18 歳未満の子 1 人 24 万、厚生 50 万を配偶者が 65 歳になるまで）− 貯蓄（預貯金＋死亡退職金）。100 万円単位に切り上げて提案。実在の制度の金額ではありません。
- 保険年齢：契約日の満年齢で、1 年未満の端数が 6 か月を超えるときは 1 歳を加える（6 か月ちょうどまでは切り捨て）。日本の生命保険で一般的な数え方を「みほん生命の規定」として実装したもので、特定の保険会社の規定ではありません。月末生まれは、6 か月後の月にその日がなければ月末（8/31 → 2/28）。うるう日生まれの扱いは決めていません。
- 契約日は申込日の翌月 1 日。料率表（保険年齢 20〜60 歳・男女、保険金額 1 万円あたりの月払・小数 2 けた）と「設計書の例」（37 歳・男性・3,900 万円 → 8,151 円）は架空の数字です。

## ぼかし

なし。お客さまの名前は見本用の名前（見本 正一 など）で、電話番号・住所は扱っていません。アドレスは開発環境の `localhost:4790` と、PDF を開いた `file:///C:/dev/…` だけです。

## 再生される内容

| STEP | 内容 | ミスと修正 |
| --- | --- | --- |
| 1 | 仕様（`docs/spec.md`：画面の流れ・端末に保存・必要保障額の式・保険年齢の規定・料率表と端数・署名と確認書）。画面と保存はできていて、計算は `TODO` | |
| 2 | 保険年齢（`insuranceAge`）と Vitest のテスト（境目：6 か月ちょうど・6 か月と 1 日・5 か月 16 日・月末生まれ、契約日は翌月 1 日） | **保険年齢の 6 か月**：生まれてからの月数（12 月 − 6 月 ＝ 6 か月）だけで数え、`>= 6` で 1 歳を加えていた → 6 か月ちょうど・5 か月 16 日が 38 歳（2 件失敗）→ 満年齢と「直前の誕生日の 6 か月後」を日付で比べる → 7 件成功 |
| 3 | 必要保障額（`needs`：割合は % の整数で計算）とテスト（見本さん 3,879.6 万円 → 3,900 万円・私立・賃貸・準備が多いとき）→ 11 件成功 | |
| 4 | 料率表（`rates.ts`）・保険料（`monthlyPremium`）とテスト（設計書の例・切り捨て・引受範囲外・10 万円単位） | **保険料が 1 円ずれる**：3,900 × 2.09 が `8150.999999999999`（浮動小数点）→ 切り捨てで 8,150 円（設計書は 8,151 円）→ 料率を銭（整数）にしてから掛ける → 15 件成功 |
| 5 | 見積もりの画面のコード（シグナルの `computed`）→ `npm start`（ng serve）→ アプリ：お客さま一覧 → 見本 正一 様（家族・訪問の記録）→ 必要保障額（グラフ、大学を私立にすると 4,300 万円）→ 見積もり（契約日 12/1・満 37 歳 6 か月 → 保険年齢 37 歳・月 8,151 円） | |
| 6 | 申込内容の確認 → 同意 → 手書きの署名 | **署名の位置**：密度 2.625 倍の画面で、線が指の位置ではなく 1/2.625 に縮んで左上に出る（canvas の画素を devicePixelRatio 倍にしたのに、描く座標は CSS ピクセルのまま）→ `ctx.scale(dpr, dpr)` → ng serve が再ビルドしてアプリを読み込み直す（申込内容は下書きなので見積もりから）→ もう一度署名 → 指の位置に線 → 確認書の PDF を保存（51 KB）・訪問の記録に「申込」→ Chrome の PDF ビューアーで確認 → PDF の作り方（harfbuzz で使う文字だけ → pdf-lib）→ 開き直しても訪問の記録が残る（Preferences） |
| 7 | テスト（15 件）→ コミット | |

ミスが起きると字幕が赤い「⚠」表示になり、該当箇所に赤い枠が出ます。修正すると緑の「✓ 修正」に変わります。

## キー操作・URL パラメータ

ほかの動画と同じです（Space 再生 / 一時停止、← / → 5 秒、R 最初から、C 字幕、H ヒント。`?t=秒`・`?from=シーン`・`?speed=1.3`・`?captions=0`・`?autoplay=1`）。

シーン番号：0 イントロ / 1 仕様の確認 / 2 保険年齢 / 3 必要保障額 / 4 保険料 / 5 アプリで確認 / 6 署名と確認書 / 7 テスト・コミット

## 作り直すとき

- プロジェクト：`C:/Users/Administrator/Documents/movie-work/app-insurance-visit/`（`hoken-visit/` が動画のプロジェクトで `node_modules/` もその中だけ、`harness/final/` は取り込みが書き換えるファイルの最終版の控え、`kakunin-c1-2026-11-02.pdf` はアプリが作った PDF の控え）。
- 取り込み：`node tools/snapshots/app-insurance-visit/capture.mjs`（テスト 6 回・ng serve・アプリの操作と撮影・署名・PDF・git のコミットまで。修正前の版を書き込んで動かし、最後に最終版へ戻します。約 6 分）。画面は `shadow-capture.cjs`（Shadow DOM ごとの DOM＋CSS。`tools/mobile/capture.js` と同じ形式なので `public/shared/mobile/` の `Mobile.Phone` がそのまま表示）。
- 確認：`npm run verify -- app-insurance-visit`・`npm run check -- app-insurance-visit`・`npm run pointer -- app-insurance-visit`・`npm run timeline -- app-insurance-visit`。
- 共通部品（エミュレーターの枠・取り込んだ画面の表示・ターミナルの一覧）は `public/shared/mobile/`（変更していません）。
