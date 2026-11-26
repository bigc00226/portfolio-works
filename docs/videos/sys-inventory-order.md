# 制作プロセス デモ — 食品卸の在庫・発注管理システムの開発（自主開発）

> 一覧ページ（`/`）と再生ページ（`/watch/sys-inventory-order`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/sys-inventory-order/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 8 分 18 秒です。

画面録画用のデモページです。Windows 11 のデスクトップを模した画面上でマウスカーソルが自動で動き、
業務用食材を扱う食品卸を想定した **在庫・発注管理システムを自主開発する工程** を順番に再生します。
出荷実績から安全在庫と発注点を計算し、出荷は賞味期限の早いロットから引き当て（FEFO）、発注提案から仕入先ごとの発注書と PDF を作ります。

**要件と開発用データ → 発注点・安全在庫 → 賞味期限の引当（FEFO）→ 在庫・発注提案の画面 → 発注書 PDF → 型チェック・テスト・コミット**

## 最初に確認していただきたいこと

- **自主開発** です。依頼主はいません。会社（サンプル食材卸・サンプル乳業・サンプル冷凍食品・サンプル食品工業）・商品・ロット・出荷実績・金額はすべて架空で、
  実在の会社・お店・人の名前、ロゴ、ドメインは出てきません。アプリは開発者の PC（`localhost:8080`）で動いているだけで、公開しているサイトはありません。
- **本物のもの**（実際に書いて動かしたもの）
  - **プロジェクトのコードは本当に動くコード** です（`tools/snapshots/sys-inventory-order/project/`：Node.js 22 で TypeScript をそのまま実行、PostgreSQL は PGlite（WebAssembly）、
    node:http の画面、pdf-lib の PDF、node:test のテスト 14 件）。VS Code に出るファイル（`js/project-src.js`）と、取り込みで実際に動かしたファイルは **同じソース** です。
  - 3 つのミスは、そのコードの段階（`tools/snapshots/sys-inventory-order/stages.js`）で実際に起きたことです：
    1. 納品予定日を暦日で足していた（`addDays`）→ テストが 2 件失敗（11/08（日）≠ 11/10）→ `addBusinessDays`（土日・祝日を除く）
    2. 引当で賞味期限の早い順に並べただけ → 期限切れ（10/31）のロットを最初に引き当て、テストが 3 件失敗 → 最低残存日数を満たさないロットを除く `filter`
    3. 発注数をバラ（本・袋）の数のままケース数にしていた → 画面で牛乳 233 ケース・発注金額 ¥2,527,800 → 入数で割ってから切り上げ（20 ケース・¥260,020）＋ テストを追加
  - **ターミナルの出力はすべて実際の出力** です（`js/run-log.js`）：`npm run db:reset`・`npm run sql`（3 本）・`node --test`（失敗と成功）・`npm run dev`（`node --watch` の再起動とリクエストのログ）・
    `npm run typecheck`・`npm test -- --experimental-test-coverage`・`git status` / `git commit` / `git log`。色は ANSI の色をそのまま写しています。
  - **ブラウザの画面はアプリが実際に返した HTML** です（`js/site-snapshot.js`）：在庫・発注提案（ミスのとき・直したあと・発注後）・発注書の一覧・発注書 2 枚。
    Chrome（ヘッドレス、新しいプロファイル）で実際に開き、ボタンを押して発注書を作った流れそのままです。
  - **発注書の PDF はアプリが作った本物** です（`assets/pdf/PO-20261101-002.pdf`）。画面は Chrome の PDF ビューアーがそれを表示したところの取り込み（`assets/pdf/PO-20261101-002.webp`）です。
  - カバレッジの表（`usableQty` と `dailySeries` にテストがない）も実際の結果です。
- **演出・再現のもの**
  - アプリの「今日」：取り込みは環境変数 `APP_TODAY=2026-11-01` で動画の日付に合わせています（`npm run dev` の画面上のコマンドには出ていません）。
  - フォルダの場所：実際の作業フォルダ（このリポジトリの外）を、画面では `C:\dev\stock-order` と表示しています（ターミナルの出力の中のパスも同じに置き換え）。ほかの出力は変えていません。
  - 動画の最初の状態：プロジェクトの土台（DB・画面・発注書 PDF・テスト）はできていて、`reorder.ts` の 4 つの関数と `allocate()` の中身を動画の中で入力します。
    取り込みでもこの状態を 1 つ目のコミットにしているので、最後の `git commit`（3 files changed）と `git log` は実際の結果です。コミットの日時と作者（`dev`）は取り込みで指定しています。
  - `npm run dev` のログは、ブラウザで開いた順に（ブラウザが前面にある間に）ターミナルへ足しています。`node --watch` が再起動で画面を消す（`ESC c`）ところは、ターミナルを空にして表しています。
    サーバーを止める Ctrl+C の表示は演出です。
  - 作業の時刻（17:00〜20:35 ごろ。録画のカットとして時計が進みます）と、ミスの順番は演出です。
- 外部のサービスにはつないでいません。ログイン・アカウント作成はしていません（npm の公開パッケージと、Google Fonts の GitHub で公開されている BIZ UDPゴシック（SIL OFL 1.1）を取得しただけです）。

## ぼかし（モザイク）

ありません。個人情報・実在の会社の情報は出てきません（データはすべて架空、アドレスは `localhost` だけ）。

## 録画の手順

1. `public/videos/sys-inventory-order/index.html` を **Google Chrome** で開く（ダブルクリックで可。サーバーは不要。`npm run dev` 中なら http://localhost:3000/videos/sys-inventory-order/index.html でも可）
   - 準備に 5〜20 秒ほどかかります（アプリの画面・フォントの先読み）。タイトル画面が出たら準備完了です
2. **F11** で全画面表示にする（推奨：1920×1080、ブラウザのズーム 100%）
3. 画面録画を開始する
4. **Space** キーで再生開始
5. 最後に「食品卸の在庫・発注管理：出荷実績からの発注点…」と出たら録画を停止

## 再生される内容

タスクバーの時計は 2026-11-01（日）17:00 から始まり、各 STEP の前に録画のカットとして進みます（17:18・17:52・18:40・19:26・20:31）。

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件と開発用データ | VS Code・ターミナル | 要件（`docs/requirements.md`）→ 営業日のカレンダー（2026 年の祝日・`addBusinessDays`）→ テーブル（`db/schema.sql`）→ 開発用データ（`scripts/seed.ts`）→ `npm run db:reset` → 商品マスタ（バラの単位と入数）・生クリームの日ごとの出荷・ロットを SQL で | 10/31 期限のロットがまだ在庫にある（このあと引当で扱う） |
| 2 発注点・安全在庫 | VS Code・ターミナル | テスト（平均 14・標準偏差 2.67 → 安全在庫 7・発注点 35）→ `safetyStock`・`reorderPoint`・`arrivalDate`・`suggest` を入力 → `node --test test/reorder.test.ts` | **納品予定日が早い**（11/06 の 2 営業日後が 11/08（日））→ `addDays` を `addBusinessDays` に → 5 件成功 |
| 3 賞味期限の引当（FEFO） | VS Code・ターミナル | `allocate()` を入力 → テスト（生クリームの 3 ロット・11/02 納品・最低残存 3 日）→ `node --test test/allocate.test.ts` → 在庫画面も同じ `allocate()` | **期限切れロットを引当**（M1101-1018 を最初に）→ 最低残存日数を満たさないロットを除く `filter` → 4 件成功 |
| 4 在庫・発注提案の画面 | VS Code・Chrome | `src/server.ts`（`reorderRows`）→ `npm run dev` → 在庫（11/02 納品分の出荷順・出荷不可 4 ロット）→ 発注提案 | **バラとケースの取り違え**（牛乳 233 ケース・¥2,527,800）→ 入数で割って切り上げ → 保存で `node --watch` が再起動 → テストを追加 → 再読み込みで 20 ケース・¥260,020（牛乳の計算を説明） |
| 5 発注書 PDF | VS Code・Chrome | `src/purchase-order.ts`（仕入先ごと・PO-日付-連番・軽減税率 8%）→ 発注書を作成（3 件）→ PO-20261101-001（11/4 納品）→ PO-20261101-002（11/6 納品）→ PDF（Chrome の PDF ビューアー）→ `src/pdf.ts`（フォントのサブセット）→ 発注後の発注提案（発注残・提案なし） | |
| 6 型チェック・テスト・コミット | ターミナル | Ctrl+C → `npm run typecheck` → `npm test -- --experimental-test-coverage`（14 件成功・カバレッジ）→ `git status` → `git add -A` → `git commit` → `git log --oneline` | |

### 日本語入力（Microsoft IME と同じ流れ）

TypeScript のコメントとテスト名の日本語（「安全在庫 = 安全係数 × 標準偏差 × √リードタイム」「納品予定日：リードタイムは営業日で数える」
「発注提案：有効在庫 + 発注残が発注点を下回ったら、…」「ケース単位に切り上げる（入数 10）」など）は、ローマ字を 1 キーずつ入力 → 変換 → 確定 の流れで入力しています。
英数字は IME をオフ（半角/全角）にして入力し、画面下に押したキーを表示します。

## キー操作 / URL パラメータ

ほかのデモと同じです（`../../README.md`）。**Space** 再生 / 一時停止、**R** 最初から、**C** 字幕、**H** ヒント、`?t=秒` `?from=シーン番号` `?speed=1.3` `?captions=0`。

## 取り込み（実際に動かす）

```
node tools/snapshots/sys-inventory-order/capture.js     プロジェクトを段階ごとに作業フォルダへ書き出して実行し、出力・画面・PDF を取り込む（30 秒ほど）
node tools/webp.js sys-inventory-order                  PDF ビューアーの画像を WebP に
npm run timeline -- sys-inventory-order                 長さ・チャプターの測定とサムネイルの撮影
```

- 作業フォルダ：`C:/Users/Administrator/Documents/movie-work/sys-inventory-order`（環境変数 `WORK_DIR` で変更可。このリポジトリの外）。
  npm のパッケージはそこに入れています（このリポジトリの `package.json`・`node_modules` には入れていません）。
- 使っているもの（すべてネイティブのバイナリなし）：Node.js 22.23（TypeScript の型の除去で `.ts` をそのまま実行）、`@electric-sql/pglite` 0.6.0（WebAssembly の PostgreSQL）、
  `pdf-lib` 1.17.1・`@pdf-lib/fontkit` 1.1.1、`subset-font` 2.9.0（harfbuzz の WebAssembly 版）、`typescript` 6.0.3（`tsc --noEmit`）、`@types/node` 22。
  フォントは BIZ UDPゴシック（SIL Open Font License 1.1、google/fonts の GitHub から取得。作業フォルダの `assets/fonts/` にだけ置き、このリポジトリには入れていません）。
- ポート 8080 が空いていることを確かめてから開発サーバーを起動し、取り込みが終わると止めます。Chrome はヘッドレスで、新しい一時プロファイルを使います。
- コードを直すときは `project/` を直して取り込み直します（VS Code の表示とターミナルの出力が同じソースから作られます）。ミスの段階は `stages.js` にあります。

## 共有部品の変更

- `public/shared/kit/kit.js`（ハイライト）：`.ts` / `.tsx` を TypeScript として表示（ステータスバーの言語が「TypeScript」に。`type`・`as`・`interface`・`string` / `number` などの色）、
  `.sql` を SQL として表示（キーワード・型・コメント・文字列）。ほかの言語の表示は変わりません。

## ファイル構成

```
index.html            ページ本体（共通の部品は public/shared/kit/ と public/shared/）
css/video.css         このデモだけの見た目（PDF ビューアーの画面、ターミナルの青と全角の幅）
js/config.js          デモの設定（工程・タイトル画面・PDF ビューアーのページ）
js/project-src.js     プロジェクトのソース（段階 0〜3・動画で入力する部分。自動生成）
js/run-log.js         ターミナルの出力（自動生成）
js/site-snapshot.js   アプリの画面（自動生成）
js/po-pdf.js          PDF ビューアーの画像と、発注書の各部の位置（自動生成）
js/apps.js            PDF ビューアーの表示
js/scenario.js        台本（シーンごとの操作・字幕・ミスと修正）
assets/pdf/           発注書の PDF と、Chrome の PDF ビューアーで表示した画像（自動生成）
```
