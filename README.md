# Apple-Works — 制作過程の動画ポートフォリオ（Next.js）

制作の一部始終を録画した「制作プロセス動画」と、制作実績・公開中のデモ・ブラウザで遊べるゲームをまとめたポートフォリオです。
Next.js（App Router・TypeScript）で作っています。

```
npm install        初回のみ（Node.js 22.18 以上）
npm run dev        開発サーバー → http://localhost:3000
npm run build      本番ビルド（ホーム・再生ページなどは静的に生成。管理画面・記録の受け口・アバターの配信はサーバーで動きます）
npm start          ビルドしたものを http://localhost:3000 で配信（管理画面・アクセス解析を使うときはこの形で動かします）
```

| ページ | URL | 中身 |
| --- | --- | --- |
| ホーム | `/` | 動画のグリッド（YouTube 風のデザイン）。上のチップで分野・スタックを絞り込みます（`/?field=system`・`/?stack=laravel`）。絞り込んでいないときは、途中に制作実績・デモの棚とゲームの棚が入ります |
| 制作実績・デモ | `/sites`（デモは `/sites?tab=demo`） | 公開中のサイト・デモのカード（ポイントするとページ全体をスクロールして表示。クリックでライブプレビュー） |
| ゲーム | `/games` | ブラウザで遊べるゲームのカード（クリックでライブプレビューの中で遊べます） |
| 検索 | `/results?search_query=<語>` | 動画・サイト・ゲームの検索（動画はタイトル・取引先・ツール・スタック・分野・概要・タグ・チャプター。サイト・ゲームは名前・サブタイトル・概要・タグ・アドレスで、スタックでは探しません。全角と半角・大文字と小文字は区別しません。空白で区切ると、すべてを含むもの） |
| チャンネル | `/about` | アバター・自己紹介（`content/profile.ts`。`/about#profile`）・このポートフォリオについて・動画で見せる理由・収録している工程・統計・最新の動画 |
| 再生 | `/watch/<id>` | プレーヤー・タイトル、右に概要（チャプターの時刻を押すとその場面から再生）と関連動画（広い画面ではページ全体はスクロールせず、右の列だけがスクロール）。`?t=秒` `&autoplay=1` `&captions=0`。登録にない id はホームへ戻ります |
| 動画の本体 | `/videos/<id>/index.html` | 1920×1080 の動画のページ（再生ページの中に表示）。`public/videos/<id>/index.html` をブラウザで直接開いても再生できます（録画用。サーバー不要） |
| 管理画面 | `/admin` | アクセス解析のダッシュボード（パスワードでログイン）。下の「管理画面とアクセス解析」 |
| ゲームの本体 | `/games/<id>/index.html` | 各ゲーム（静的な HTML / JavaScript。`/games` のライブプレビューの中でも遊べます。Next.js は `public/` のフォルダーの URL で index.html を返さないので、URL は index.html まで） |
| アバター | `/brand/avatar`・`/brand/config` | ロゴ・タブのアイコン・動画の透かしの画像と、透かしの位置（管理画面で変更。下の「アバターと動画の透かし」） |

以前の静的版の URL（`index.html`・`watch.html?v=<id>`）は、新しい URL へ転送されます（`next.config.ts`）。リデザイン前の一覧のタブの URL（`/#general`・`/#demo`・`/#game`）は、`/sites`・`/sites?tab=demo`・`/games` へ移ります。

## ファイル構成

```
movie/
├── app/                          ページ（Next.js App Router）
│   ├── (site)/                   サイトのページ（YouTube 風の共通の枠。専用のレイアウト・CSS・フォント）
│   │   ├── layout.tsx            <html>・フォント（next/font：Roboto / Noto Sans JP）・最初の描画の前に配色・ガイド・シアターを決めるスクリプト・枠（Shell）
│   │   ├── page.tsx              ホーム（チップ・動画のグリッド・棚）
│   │   ├── sites/ · games/       制作実績・デモ／ゲームのページ
│   │   ├── results/              検索結果
│   │   ├── about/                チャンネルのページ
│   │   ├── watch/[id]/page.tsx   /watch/<id>（プレーヤー・概要・関連動画。全動画を静的に生成）
│   │   └── site.css              サイトの見た目（色は冒頭の変数。[data-theme="light"] で明るい配色）
│   ├── (admin)/                  管理画面（別レイアウト。admin.css）
│   │   └── admin/                ダッシュボード・visitors（IP 別）・videos・history・settings（アバター・透かし・パスワードなど）・login・export（CSV）・actions.ts（フォームの処理）
│   ├── brand/                    avatar/route.ts（アバターの画像）・config/route.ts（透かしの位置と画像の版）
│   └── api/track/route.ts        アクセスの記録の受け口（POST）
├── components/
│   ├── site/                     Shell（マストヘッド・ガイド・スマホの下のバー）· Masthead（検索と候補）· HomeFeed · SitesFeed · Results · VideoTile · SiteTiles · WatchMeta（タイトル・概要）· Related（関連動画）· Avatar（ロゴ）· Scroller（横に送る行）· Preview · SitePreview（ライブプレビュー）· ThemeToggle · icons · types
│   ├── player/Player.tsx         プレーヤー（シーク・字幕・全画面・シアター・透かし・終了画面・キー操作）
│   ├── admin/                    管理画面の部品（charts.tsx：グラフ一式・Dashboard・VideoViews・Feed・Shell・ui）
│   └── Tracker.tsx               アクセスの記録（サイトのレイアウトに入っています）
├── content/                      ★ 掲載内容（レジストリ）。ここだけを編集します
│   ├── videos.ts                 制作動画
│   ├── sites.ts                  制作実績（一般）・デモ・ゲーム
│   ├── profile.ts                自己紹介（チャンネルのページ・チャンネル名の下の紹介文）
│   └── tabs.ts                   制作実績・デモ・ゲームのページの見出しと説明文
├── generated/                    ツールが書き出すデータ（手で編集しない）
│   ├── timeline.json             動画の長さ・チャプターの開始時刻（npm run timeline）
│   └── captures.json             サイトのプレビュー画像の撮影日・ファビコン（npm run capture）
├── lib/
│   ├── types.ts                  レジストリの型
│   ├── registry.ts               レジストリ＋生成データ（並び順・チャプター・アイコン）
│   ├── paths.ts                  id から決まるすべての URL
│   ├── image-size.ts             WebP の縦横サイズ（ビルド時に読む）
│   ├── categories.ts             動画の分類：分野 → スタック（ホームのチップ・ガイド・関連動画・カードのラベル・管理画面で共通）
│   ├── brand.ts                  チャンネルの名前・アバターの URL・透かしの位置の選択肢（サイトと管理画面で共通）
│   ├── feed.ts                   ページに渡すカードのデータ（関連動画の順・検索の候補・ガイドの分野とスタック）
│   ├── text.ts                   検索の語の正規化（全角と半角・大文字と小文字）
│   ├── track-inline.ts · track-client.ts   アクセスの記録（ブラウザー側）
│   └── server/                   サーバー側：db.ts（SQLite：Turso・ファイル・一時ファイル）・auth.ts（ログイン）・track.ts（記録）・stats.ts（集計）・client.ts（IP・ブラウザー・OS の判定）・brand.ts（アバターと透かしの保存）
├── data/analytics.sqlite         アクセス解析のデータベース（`npm start` のサーバーで使うとき。最初のアクセスで自動で作られます。Git には入れません）
├── public/                       そのまま配信するファイル
│   ├── videos/<id>/              動画のページ本体（index.html・js・css・assets）
│   ├── games/<id>/               ゲームのページ（index.html・js・css・icon.svg・images.json・img/）
│   ├── site/avatar.webp          初期のアバター（管理画面で画像を変えていないとき・初期に戻したとき）
│   ├── shared/                   動画のページの共通部品（時計・ポインター・IME・Windows 11・VS Code・アイコン・ファビコン・ロゴ）
│   │   ├── kit/                  Shopify と WordPress の動画の共通部品（エディタ・ターミナル・ブラウザ・管理画面・ストアの表示）
│   │   ├── wordpress/            WordPress の本物の画面（取り込んだもの）の表示（wp-frame.js・wp.css）
│   │   └── games/                ゲームの共通部品（kit.js：保存・効果音と BGM の合成・画面合わせ・ダイアログ／kit.css）
│   └── thumbs/                   動画のサムネイル（videos/<id>.webp）・サイトのプレビュー画像（sites/<id>-pc|full|sp.webp）
├── docs/videos/<id>.md           各動画の説明（内容・本物と再現の区別・録画の手順）
├── docs/games/                   ゲームの作り方（README.md）・各ゲームの説明（<id>.md）・画像の生成プロンプト（prompts/<id>.md）
├── docs/site/images.md           以前の一覧ページのデザインの画像の生成プロンプト（今のデザインでは使っていません）
├── tools/                        撮影・測定・確認のツール（下表）
│   ├── wp/playground.js          WordPress の本物の管理画面の取り込み（WordPress Playground）
│   └── snapshots/<id>/           その動画専用の取り込みスクリプト（と確認用の test/）
└── next.config.ts · tsconfig.json · eslint.config.mjs · package.json
```

**id が唯一の名前です。** 動画の id（例：`nissin-store`）が、`public/videos/<id>/`・`public/thumbs/videos/<id>.webp`・`/watch/<id>`・
`generated/timeline.json` のキー・`docs/videos/<id>.md`・`tools/snapshots/<id>/` をすべて決めます（レジストリにパスは書きません）。
サイトの id も同じく `public/thumbs/sites/<id>-*` を決めます（一般・デモ・ゲームで重ならない名前に。重なるとツールがエラーで知らせます）。

## 掲載内容を変えるとき（レジストリ）

| やりたいこと | 手順 |
| --- | --- |
| 動画を追加 | ① `public/videos/<id>/` に動画のページを作る ② `content/videos.ts` にエントリーを追加 ③ `npm run timeline -- <id>`（長さ・チャプター時刻・サムネイル）④ `npm run verify -- <id>`・`npm run check -- <id>`・`npm run pointer -- <id>` |
| 台本を変更 | `npm run timeline -- <id>`（サムネイルの場面は `thumbAt`） |
| サイト（一般・デモ）を追加 | `content/sites.ts` の `links` / `demos` にエントリーを追加 → `npm run capture -- <id>`（プレビュー画像・ファビコン）。`stack` は社内用のメモで、画面にもブラウザに送るデータにも出ません。ファビコンが Next.js などの既定のもの（フレームワークがわかる）なら `logoFrom` にサイトのロゴの要素（`img`・`svg`・ほかの要素）を書くと、それを撮ってアイコンにします。開くとお知らせなどの小窓が出るサイトは `dismiss` に閉じるボタンを書くと、撮影の前に押します |
| ゲームを追加 | ① `public/games/<id>/` にゲームを作る（`docs/games/README.md`）② `npm run game-images -- <id>`・`npm run game-check -- <id>` ③ `content/sites.ts` の `games` に `url: '/games/<id>/index.html'` で追加 → `npm run capture -- <id>` |
| ゲームの画像を差し替え | `docs/games/prompts/<id>.md` のプロンプトで生成 → `public/games/<id>/img/<name>.png` に保存 → `npm run game-images -- <id>` → `npm run capture -- <id>` |
| 制作実績・デモ・ゲームのページの見出しと説明文 | `content/tabs.ts` |
| 自己紹介の文面 | `content/profile.ts`（キャッチコピー・本文の段落・強調する目標の一文） |

ホームの並び順は画面上の日付（`recorded`）の新しい順で、自動で決まります。型は `lib/types.ts`。ツールも同じ `content/*.ts` を読みます（Node.js 22.18 以上は TypeScript をそのまま読み込めます）。

## サイトのデザイン（2026-12-14 YouTube 風にリデザイン）

サイト名は **Apple-Works**（2026-12-14 に Trust Portfolio から変更。名前とハンドル `@apple-works` は `lib/brand.ts` の `CHANNEL`）。動画サイトの見慣れた形（上のマストヘッド・左のガイド・サムネイルのグリッド・再生ページ）にそろえています。YouTube のロゴ・名前・赤は使わず、ロゴはチャンネルのアバター、差し色は青です（暗い配色 `#3d8bff`・明るい配色 `#1f6bff`。`app/(site)/site.css` 冒頭の `--brand`）。

- **枠**（`components/site/Shell.tsx`）：マストヘッド（ガイドのボタン・ロゴ・検索・配色の切り替え・チャンネルへのアバター）と左のガイド（ホーム・制作実績・デモ・ゲーム／チャンネル・自己紹介・収録している工程／分野／スタック）。ガイドは幅 1313px 以上で開いた形、792〜1312px で細い形（アイコンだけ）、それより狭いとボタンで開く引き出しです（再生ページはいつも引き出し）。広い画面でたたむと、その状態をブラウザに保存します（`pp-guide`）。幅 600px 未満では下にバー（ホーム・制作実績・ゲーム・チャンネル）が出ます。
- **検索**（`components/site/Masthead.tsx`）：打つと候補（分野・スタック・動画のタイトル・サイトとゲームの名前）が出ます。↑↓ で選び、Enter で `/results`、Esc で閉じます。`/` キーで検索欄へ。幅 656px 未満では虫眼鏡のボタンで開きます。
- **ホーム**（`components/site/HomeFeed.tsx`）：チップとグリッド。列の数は表示の幅で決まり（コンテナークエリで 1〜5 列）、絞り込んでいないときは 8 本目の後に制作実績・デモの棚、20 本目の後にゲームの棚が入ります。カードに日付は出しません。
- **動画のサムネイル**（`components/site/VideoTile.tsx`）：ホーム・検索結果・チャンネル・再生ページの右の一覧の、すべての動画のサムネイルの中央に薄い再生マークを出し、ひと目で動画とわかるようにしています（2026-12-14）。カードにマウスを乗せると青くなり、少し大きくなります。
- **再生ページ**（`app/(site)/watch/[id]/page.tsx`）：左にプレーヤー・タイトル・チャンネルの行（共有・サイトを開く）、右に概要（実績の説明。クリックで全文。チャプターの時刻を押すとその場面から再生。2026-12-14 にプレーヤーの下から右へ移しました）と関連動画（同じスタック → 同じ分野 → ほかの順。チップで絞り込み）。
  - **幅 1017px 以上：ページ全体はスクロールしません**（2026-12-14）。画面の高さいっぱいに、左はプレーヤー（タイトルとチャンネルの行が下に見える大きさ。`site.css` の `--meta-room`）、右は概要と関連動画の一覧（右の列だけがスクロール。関連動画のチップは上に残ります）。
  - **幅 1017px 未満**：1 列（プレーヤー・タイトル・概要・関連動画の順）。プレーヤーは上に留まり、その下がスクロールします（高さ 500px 以下の横向きの画面では、プレーヤーもスクロール）。
  - **シアターモード**（`T`）：プレーヤーを幅いっぱいに表示し（その下の左にタイトル、右に概要と関連動画）、ページ全体をスクロールします（状態を保存。`pp-theater`）。
- **制作実績・デモ／ゲーム**（`components/site/SitesFeed.tsx`・`SiteTiles.tsx`）：サイトはポイントするとページ全体の画像がスクロールし、クリックでライブプレビュー（`SitePreview.tsx`）。ゲームはスマホの画面の形のカードです。
- **チャンネル**（`app/(site)/about/page.tsx`）：カバー・アバター・名前と本数・キャッチコピーと目標の一文（「自己紹介を読む」）・タブ（動画・制作実績・デモ・ゲーム・概要）・**自己紹介**（`content/profile.ts`）・このポートフォリオについて・動画で見せる理由・収録している工程・統計情報。
- **配色**：暗い配色（`#0f0f0f`）と明るい配色（`#ffffff`）。右上のボタンで切り替え、ブラウザに保存します（`pp-theme`。まだ選んでいない人には端末の設定に合わせます）。最初の描画の前に `app/(site)/layout.tsx` のスクリプトが配色・ガイド・シアターを決めるので、ちらつきません。
- 端末で「視差効果を減らす」を選んでいるときは、カードのスクロールなどの動きを止めます。
- 以前のデザイン（2026-11-19：ヒーロー・ショーリール・タブの一覧）の部品は削除しました。そのデザインで使っていた画像（`public/site/img/`・`public/site/images.json`・[docs/site/images.md](docs/site/images.md)）は画像サンプルのままで、今のデザインでは使っていません（チャンネルのカバーと工程は CSS と番号で描いています）。

### アバターと動画の透かし（2026-12-14）

ロゴ（マストヘッド・管理画面）・ブラウザーのタブのアイコン・動画の横のチャンネルのアイコン・すべての動画の透かしは、同じアバターの画像です。`/admin/settings` の「アバター」で変更できます。

- **画像の変更**：PNG・JPEG・WebP・GIF を選ぶと、ブラウザーの中で中央を正方形に切り抜き、512px 以下に縮めて保存します（900 KB まで）。保存先はアクセス解析と同じデータベース（`meta` 表）なので、Vercel（Turso）でもそのまま使えます。「初期の画像に戻す」で `public/site/avatar.webp` に戻ります。
- **透かしの位置**：右上・左上を選べます。再生ページのプレーヤーが `/brand/config` を読んで、動画の画面の角に表示します（全画面・シアターモードでも同じ位置）。
- **反映**：サイトのページは静的に生成しているため、ロゴの画像は `/brand/avatar` から配信し、ブラウザーは最大 1 分ほど前の画像を使います。透かしと管理画面のロゴは版つきの URL なので、すぐに変わります。
- 丸く切り抜いて表示するので、絵や文字を中央に寄せた正方形の画像がきれいに収まります（初期の画像は、右上の「嬉しい！」の端が少し切れます）。

### 画像の形式（WebP）

- `public/` の画像（動画の中に映るサイトの画像・サムネイル・Windows のアイコン・マウスポインター）は **すべて WebP** です。
  Next.js への移行時に変換した 10 本分は、変換前 144.0 MB → 変換後 93.5 MB（2,894 枚、35% 減）。WordPress の 12 本は取り込みの最後に WebP に変換しています。写真は非可逆（品質 80）、ロゴ・UI の画像は劣化のない可逆圧縮、アニメーション GIF はアニメーションのまま変換しています。
- `npm run webp`（`tools/webp.js`）が変換と同時に、HTML・JS（取り込んだサイトのスナップショットを含む）・CSS の中の参照を書き換えます。
  動画の中で入力しているソースコードの文字（例：Né の Astro のコードの `/photos/….jpg`）は、実際のサイトのファイル名のままにしてあります。
- `npm run snapshot -- <id>` でサイトを取り込み直すと、最後に自動で WebP に変換されます。サムネイル・サイトのプレビュー画像も最初から WebP で撮影します。
- 一覧ページの画像は `next/image` で表示し、カードの大きさに合わせて縮小した WebP が配信されます。
- ファビコン（`public/shared/favicons/`・`public/thumbs/sites/*-icon.*`）だけは、ブラウザのタブと同じ見た目にするため元の形式（ICO・PNG・SVG）のままです。

## 動画の分類と絞り込み（分野 → スタック。2026-11-27）

動画は 2 段で分類しています（`lib/categories.ts`）。各動画は `content/videos.ts` の `stack` にスタックのキーを書き、分野はスタックから決まります。次のものが、すべてこの分類を使います。

- ホームのチップ・ガイドの「分野」「スタック」・関連動画のチップ
- カードのラベル（スタック名）
- 再生ページの概要の上（スタック・分野）
- 検索（スタック名・分野名でも見つかります）・チャンネルの「分野」
- 管理画面の集計（分野別の再生・関心・視聴時間、表の「分野・スタック」）

| 分野 | スタック |
| --- | --- |
| ウェブ制作 | WordPress・EC-CUBE・Shopify・makeshop・STUDIO・Wix・Astro |
| システム開発 | Node.js・Next.js・NestJS・Nuxt・Laravel・Django・FastAPI・Ruby on Rails・Spring Boot・ASP.NET Core・Go・Rust・kintone |
| モバイルアプリ | React Native・Flutter・Kotlin Multiplatform・.NET MAUI・Jetpack Compose・Ionic・Capacitor・LINE ミニアプリ・PWA |
| AI | transformers.js・tesseract.js・TypeScript・scikit-learn・LightGBM・PyTorch・YOLO・Hugging Face・LangGraph・OR-Tools・Prophet・GiNZA・MLflow |
| データ基盤 | BigQuery・Cloud Run・Dataform・Google Apps Script・FileMaker 連携・Claude Code |

- **表示と並び**：動画のない分野・スタックは出しません。スタックは動画の多い順に並べ、同じ数なら `STACKS` の順（言語ごとにまとめた順）です。
- **スタックを増やすとき**：`STACKS` に 1 行足します。書くのはキー・分野・名前・小さく添える言語など・点の色です。`stack` の型はキーの一覧なので、書き間違えると型チェックで止まります。
- **URL**：`/?field=system`（分野）や `/?stack=laravel`（スタック。分野も決まる）で開くと、その絞り込みの状態になります。選び直すと URL も書き換わります（履歴は増やしません）。今はないキーは無視します。
- **チップ**（`components/site/HomeFeed.tsx`）：「すべて」・分野・区切り・スタックを 1 行に並べ、はみ出すと左右の矢印で送ります（`Scroller.tsx`）。分野を選ぶとその分野のスタックだけになり、スタックを選ぶと分野も決まります。

## 本物の画面と再現の区別

動画の中の画面は、公開されているもの・オープンソースのものは **本物を取り込んで表示** し、ログインが必要で取り込めないものだけを **見た目を似せた再現** にしています（各動画の詳細は `docs/videos/<id>.md`）。

| 画面 | 動画 | 本物 / 再現 | 内容 |
| --- | --- | --- | --- |
| 各サイト・ストアの画面（PC / スマホ） | 全 28 本 | **本物** | 公開中のサイトを、サイト自身のスクリプトが動いた後の状態で取り込んだもの（HTML・CSS・画像。`npm run snapshot -- <id>`） |
| Shopify テーマストア | GREEN BASE | **本物** | themes.shopify.com（日本語）の一覧・検索候補・Flow のページ（2026-11-17 取得） |
| GitHub Actions | Soup Stock Tokyo | **本物** | 公開リポジトリの実行ページを取り込み、名前を動画のものに置換。ログイン後のヘッダーも GitHub 自身のコードで描画。ログの文面・ボタンは再現（ログはログインが必要） |
| Schema Markup Validator・view-source | Né | **本物** | validator.schema.org に動画のソースを実際に検証させた画面、Chrome 自身の view-source の表示 |
| Sveltia CMS | Né | **本物** | オープンソースの Sveltia CMS（v0.268.0）を、サイト自身の設定でローカルに動かして取り込んだ画面 |
| Chrome の PDF ビューア・見積書 PDF | KANADEMONO | **本物** | 見積書を実際に PDF にし、Chrome の PDF ビューアで開いた画面 |
| 顧客アカウントのログイン画面 | KANADEMONO | **本物** | ストアの実際のログイン画面（確認コードの画面・注文一覧はログインが必要なため再現） |
| Lighthouse のレポート | SANYO | **本物** | Lighthouse 13.6 のレポート描画そのもので、ストアの実際の測定結果を表示（スコアの数値は工程の説明に合わせて設定、DevTools の枠は再現） |
| makeshop のログイン画面 | 旅わが・日清・Hanahiro・Lafayette | **本物** | console.makeshop.jp のログイン画面（GMO のヘッダー・ロゴ・フォームとも本物） |
| WordPress の管理画面（ACF を含む） | NOT A HOTEL | **本物** | WordPress Playground（ブラウザで動く本物の WordPress 7.1・日本語）に、動画のテーマ・ACF・ハウスのデータを入れて取り込んだ 13 画面。アドレスは開発環境の localhost:8888 に置き換え |
| WordPress の管理画面・プラグインの画面・フロントの出力 | WordPress の 12 本 | **本物** | 同じく WordPress Playground（WordPress 7.1.4・日本語）に、各サイトの公開データ（ページ・投稿・商品・イベントなど）と wordpress.org の本物のプラグイン（Contact Form 7・WooCommerce・ACF・SEO SIMPLE PACK・All in One SEO・Booking Package・B2BKing・Members・Duplicate Post・WP Super Cache・All-in-One WP Migration ほか）を入れ、動画の操作を実際に行って取り込んだ画面。独自プラグインの動画では、エディタで入力するのと同じソースを実際に動かした画面（`tools/wp/playground.js`） |
| 有料のテーマ・プラグイン、外部サービス | WordPress の 12 本 | 再現 | 有料のもの（TCD のテーマ・Arkhe Blocks Pro・WooCommerce Subscriptions・Booking Package の有料版の決済など）はインストールできないため、近い無料の構成か、見た目の再現（各動画の docs に明記）。サーバー・DNS・外部 API・受信トレイも再現 |
| VS Code | Shopify・WordPress の動画ほか | 本物の部品で再現 | 今の既定の見た目：Dark Modern テーマの色、VS Code 自身のアイコン（codicon）、Seti のファイルアイコン、ミニマップ（`public/shared/vscode.*`。VS Code はオープンソース） |
| makeshop の管理画面（ログイン後） | 旅わが・日清・Hanahiro・Lafayette | 再現 | ログインが必要なため。ロゴ・アイコン・色・ページの名前と URL は管理画面自身の公開ファイルから |
| Shopify の管理画面・テーマエディタ | Shopify の 6 本 | 再現 | ログインが必要なため。左上のロゴ・タブのファビコンは本物 |
| STUDIO のエディタ | 吉武工務店・ワイエス建装・長谷川興業 | 再現 | ログインが必要なため。左上のロゴ（/S）・タブのファビコンは本物。キャンバスの中は各サイトを取り込んだ本物の HTML・CSS で、右パネルの値も本物の CSS から |
| Wix のエディタ | ライト光機・Nagomi | 再現 | ログインが必要なため。ロゴ・タブのファビコン・ブランドの青（#116dff）は本物（`public/shared/wix/`）。キャンバスの中は各サイトを取り込んだ本物のページ |
| Figma | Né・NOT A HOTEL | 再現 | デスクトップアプリでログインが必要なため。タスクバーのアイコンは本物 |
| Google Analytics・Tag Manager・Tag Assistant・Gmail | Né・KANADEMONO・WordPress（お問い合わせ・予約） | 再現 | ログインが必要なため。タブのファビコンは本物 |
| 自主開発のアプリの画面・テスト・ターミナルの出力 | システム開発・AI の 14 本 | **本物** | 作業フォルダーで実際に動かしたアプリをヘッドレス Chrome で開いて取り込んだ画面（DOM・CSS）、テスト・サーバーのログ・SQL の結果・PDF・CSV（`tools/snapshots/<id>/`） |
| モバイルアプリの画面 | モバイルアプリの 6 本 | **本物** | Expo（React Native）のコードを esbuild-wasm で react-native-web 用にビルドし、本物のサーバーにつないで実際に操作した画面（`tools/mobile/capture.js`）。受付・店舗・事務所の Web 画面も同じ |
| エミュレーターの枠・Android の部品・Expo / Metro の出力 | モバイルアプリの 6 本 | 再現 | Android SDK・Metro はこの PC で使っていないため。Expo の QR コードは qrcode-terminal（Expo CLI が使うもの）で描いた本物 |
| AI のモデルの出力 | AI の 7 本 | **本物** | 埋め込み（multilingual-e5-small）・分類器・OCR（tesseract.js）・音声認識（Whisper tiny / base / small）・感情分析・画像の特徴（DINOv2-small）・需要予測とレコメンドの計算を、この PC で実際に動かした結果（transformers.js はヘッドレス Chrome の WebAssembly）。通話の音声は架空の台本をこの PC で音声合成（Kokoro-82M）したテスト用、外観検査の製品画像はスクリプトで描いた合成画像 |
| LLM の回答文 | RAG・メール分類・通話の要約 | 再現 | API キーがないため。LLM に送る内容（抜粋・質問）と呼び出すコードは本物 |
| さまざまなスタックの開発ツールの出力・アプリの画面 | 第 2 弾の 30 本 | **本物** | PHP（php-wasm）・Python・Ruby・Java・C#・Go・Rust・Kotlin・Dart・TypeScript のプロジェクトを作業フォルダーで実際にビルド・実行した出力（テスト・ビルド・サーバーのログ・負荷テスト・ベンチマーク）と、動いているアプリから取り込んだ画面（DOM・CSS）。データベースは PostgreSQL（PGlite を pglite-server で）か SQLite |
| Flutter・Jetpack Compose・Compose Multiplatform の画面 | モバイルの 5 本 | **本物** | 実際のコードから描いた画面のスクリーンショット（Flutter の Web 版をヘッドレス Chrome で操作・Paparazzi（layoutlib）・Compose のデスクトップのテスト実行）。Paparazzi の画面の間のタップとスキャナーは再現 |
| エミュレーターの枠・端末への出力・LINE の画面・ネイティブのシェル | 第 2 弾のモバイルの 10 本 | 再現 | この PC には Android のエミュレーターと iOS の環境がないため。Capacitor・Ionic・MAUI のネイティブのシェルは動かさず、同じコードの Web の部分を実際に動かした |
| Python の AI（学習・評価・最適化・予測・言語処理・ローカル LLM） | 第 2 弾の AI の 10 本 | **本物** | scikit-learn・LightGBM・PyTorch・YOLO・Hugging Face Transformers・GiNZA・OR-Tools・Prophet・MLflow・llama.cpp を CPU で実際に動かした数字と出力。画像・ログ・取引などのデータは合成（各 docs に作り方） |
| データ基盤のコード・SQL・テスト・ターミナルの出力 | データ基盤の 10 本 | **本物** | Python・BigQuery の SQL・Dataform の SQLX・Apps Script を作業フォルダーで実際に動かした結果。BigQuery の SQL は自作のローカルの検証環境（`tools/bq_local.py`：sqlglot で DuckDB に変換。分割・クラスタ・dry run の読み取り量・`INFORMATION_SCHEMA.JOBS` も同じ規則で）で実行 |
| Google Cloud のコンソール・Apps Script・スプレッドシート・Gmail・GitHub Actions・Claude Code の画面 | データ基盤の 10 本 | 再現 | ログインが必要なため（Claude Code も動かしていません）。ロゴとタブのファビコンは本物（`public/shared/gcp/`・`gws/`・`gh/`）。コンソールに出るテーブル・スキーマ・クエリの結果は、ローカルで実際に作ったもの |
| kintone のカスタマイズ・プラグイン・同期のコード・テスト・ターミナルの出力・画面の中身 | kintone の 4 本 | **本物** | 作業フォルダーで実際に動かした結果。cli-kintone・`@kintone/rest-api-client`・dts-gen は本物を、自作の kintone-local（`tools/kintone-local/`。cybozu developer network の公開の仕様から作ったローカルの代わり）に向けて実行。画面の中身は、適用したカスタマイズ・プラグインをその画面で実際に動かしたもの。見積書の PDF のタブは Chrome の PDF ビューアーの画面 |
| kintone の画面の見た目 | kintone の 4 本 | 再現 | 本物の kintone（cybozu.com）は契約とログインが必要なため。kintone ヘルプの画面写真をもとに再現（ロゴとタブのファビコンは本物） |
| Windows 11・Chrome の枠（タブ・アドレスバー） | 全 104 本 | 再現 | アプリの画面のため取り込めません。アイコン・マウスポインター・ファビコンは本物（下表） |

ログインが必要な画面（Shopify・makeshop の管理画面、STUDIO・Wix のエディタ、Figma、Google のツール）も、各サービスにご自身のアカウントでログインした状態であれば、同じ方法で本物を取り込めます。

## 再生ページの操作

- 再生 / 一時停止、次の動画、時刻と今のチャプター名、シークバー（チャプターの区切り付き。ポイントすると時刻とチャプター名）、字幕（CC）、キー操作の一覧、シアターモード、全画面
- 再生中にマウスを約 2.6 秒止めると、操作バーとポインターが隠れます（一時停止中は出たまま）
- 操作バーが出ている間は、動画内の字幕が操作バーに重ならない位置まで上がります
- キー操作：`Space` / `K` 再生・一時停止、`←` `→` 5 秒、`J` `L` 10 秒、`0`〜`9` 0〜90% の位置、`Home` 先頭、`End` 最後、`C` 字幕、`F` 全画面、`T` シアターモード、`Shift`+`N` 次の動画、`?` キー操作の一覧（検索欄に入力中は効きません）
- 画面をクリックで再生 / 一時停止、ダブルクリックで全画面。最後まで再生すると、もう一度再生と関連動画 4 本が出ます
- 動画の画面の右上（または左上）にアバターの透かしを表示します（「アバターと動画の透かし」）

動画は 1920×1080 の画面として描画され、ウィンドウに合わせて拡大・縮小されます（全画面の 1920×1080 で等倍）。

### シークの仕組み

各動画は、台本どおりに画面を動かす HTML です。`public/shared/stage.js` の時計は、台本のすべての待ち時間を時刻順に 1 つずつ処理し、乱数も固定の種から作るため、
何度再生しても「1:23 の画面」は同じになります。先へ移動するときはその時刻まで画面の裏で高速に進め、前へ戻るときは動画のページを読み込み直して高速に進めます。
再生ページ（`components/player/Player.tsx`）と動画のページは `postMessage` でやり取りします。

## 動画の一覧

| 動画（id） | 再生ページ | 長さ | 画面上の日付 |
| --- | --- | --- | --- |
| コールセンターの入電予測と人員計画の開発（時系列予測・アーラン C）（`ai-call-forecast`） | `/watch/ai-call-forecast` | 8:39 | 2026/11/01 07:30〜（途中でカット） |
| NOT A HOTEL ブランドデザインから WordPress 公開まで（`notahotel`） | `/watch/notahotel` | 5:26 | 2026/11/01 10:18〜 |
| 株式会社吉武工務店 コーポレートサイト制作（`yoshitake-koumuten`） | `/watch/yoshitake-koumuten` | 5:31 | 2026/11/01 10:42〜 |
| 美容室チェーン向け 予約・顧客管理システムの開発（予約枠の競合防止）（`sys-salon-booking`） | `/watch/sys-salon-booking` | 7:39 | 2026/11/01 13:00〜（途中でカット） |
| Né（ネ）オーベルジュ Web サイト制作（`ne-auberge`） | `/watch/ne-auberge` | 5:50 | 2026/11/01 15:36〜 |
| 食品卸の在庫・発注管理システムの開発（発注点・賞味期限の引当）（`sys-inventory-order`） | `/watch/sys-inventory-order` | 8:18 | 2026/11/01 17:00〜（途中でカット） |
| 安否確認アプリの開発（地震情報で自動配信・回答の集計・未回答者への再通知）（`app-safety-check`） | `/watch/app-safety-check` | 8:01 | 2026/11/01 20:40〜（途中でカット） |
| 業務データを集める BigQuery のデータ基盤（パーティション分割・クラスタリング・費用の見積もり）（`data-bq-dwh`） | `/watch/data-bq-dwh` | 7:13 | 2026/11/02 07:00〜（途中でカット） |
| 日清食品グループ オンラインストア makeshop から Shopify への移行（`nissin-store`） | `/watch/nissin-store` | 7:40 | 2026/11/02 10:12〜 |
| 賃貸管理の退去精算システムの開発（日割り家賃・原状回復の負担割合・敷金精算）（`sys-rent-settlement`） | `/watch/sys-rent-settlement` | 8:11 | 2026/11/02 10:30〜（途中でカット） |
| Stand by Beauty Clinic 12-1月限定キャンペーンのランディングページ制作（`wp-stand-by-lp`） | `/watch/wp-stand-by-lp` | 6:17 | 2026/11/02 13:30〜（途中でカット） |
| テイクアウト注文アプリの開発（React Native・注文のリアルタイム反映）（`app-takeout-order`） | `/watch/app-takeout-order` | 8:07 | 2026/11/02 16:00〜（途中でカット） |
| 保険代理店の営業支援アプリの開発（必要保障額の試算・保険年齢・電子署名）（`app-insurance-visit`） | `/watch/app-insurance-visit` | 7:39 | 2026/11/02 18:00〜（途中でカット） |
| サブスクの解約予測と要因分析の開発（機械学習・SHAP・施策の対象選び）（`ai-churn-predict`） | `/watch/ai-churn-predict` | 8:24 | 2026/11/03 07:30〜（途中でカット） |
| あみだ池大黒オンラインショップ EC-CUBE 4 専用プラグイン開発（ギフトのし：外のし・内のし／表書き／名入れ）（`ec-daikoku-plugin`） | `/watch/ec-daikoku-plugin` | 10:08 | 2026/11/03 10:12〜 |
| 旅するように和菓子と出逢う makeshop クリエイターモード移行（`tabisuruwagashi`） | `/watch/tabisuruwagashi` | 5:22 | 2026/11/03 13:18〜 |
| 社内ナレッジ RAG チャットボットの開発（就業規則・業務マニュアル）（`ai-rag-knowledge`） | `/watch/ai-rag-knowledge` | 8:44 | 2026/11/03 15:00〜（途中でカット） |
| フランチャイズ本部と加盟店の売上報告システムの開発（マルチテナント・権限・ロイヤリティ）（`sys-franchise-report`） | `/watch/sys-franchise-report` | 8:25 | 2026/11/03 16:50〜（途中でカット） |
| 介護事業所の勤怠・給与計算システムの開発（時間外・深夜・36 協定）（`sys-attendance-payroll`） | `/watch/sys-attendance-payroll` | 7:48 | 2026/11/03 19:30〜（途中でカット） |
| Cloud Run ジョブと Cloud Scheduler で毎朝動く Python のデータ連携（再実行しても二重にならない・失敗の記録と通知）（`data-etl-cloudrun`） | `/watch/data-etl-cloudrun` | 7:16 | 2026/11/04 07:00〜（途中でカット） |
| 仁秀 NINSHU WooCommerce による EC サイト構築（`wp-ninshu-woocommerce`） | `/watch/wp-ninshu-woocommerce` | 9:06 | 2026/11/04 10:05〜 |
| 図書館の予約・貸出システムの開発（予約の順番・取り置き・延滞）（`sys-library-reserve`） | `/watch/sys-library-reserve` | 7:52 | 2026/11/04 10:20〜（途中でカット） |
| GREEN BASE テーマ選定とメタフィールドによる商品ページのカスタマイズ（`green-base`） | `/watch/green-base` | 6:14 | 2026/11/04 13:40〜 |
| maru earth WordPress マリンツアー予約・参加者管理システムの構築（`wp-maruearth-booking`） | `/watch/wp-maruearth-booking` | 7:30 | 2026/11/04 15:30〜（途中でカット） |
| フィットネスジム会員アプリの開発（QR チェックイン・混雑度・オフライン同期）（`app-gym-member`） | `/watch/app-gym-member` | 7:24 | 2026/11/04 19:00〜（途中でカット） |
| いちごの等級判定 AI の開発（画像分類の学習・Grad-CAM・現場の端末での推論）（`ai-produce-grading`） | `/watch/ai-produce-grading` | 8:31 | 2026/11/04 21:00〜（途中でカット） |
| BtoB 受発注データ連携バッチの開発（取引先ごとの CSV・固定長・再実行）（`sys-edi-batch`） | `/watch/sys-edi-batch` | 7:45 | 2026/11/05 07:00〜（途中でカット） |
| SANYO ONLINE STORE 既存ストアの機能改善（ブランド横断の絞り込み・店舗在庫 / OMO・表示速度）（`sanyo-online-store`） | `/watch/sanyo-online-store` | 7:28 | 2026/11/05 09:55〜 |
| 領収書・請求書の OCR と会計仕訳の自動作成（`ai-receipt-ocr`） | `/watch/ai-receipt-ocr` | 8:07 | 2026/11/05 11:10〜（途中でカット） |
| 京橋ウェルネスクリニック・かとう歯科 お問い合わせフォームの構築（`wp-clinic-contact-form`） | `/watch/wp-clinic-contact-form` | 6:12 | 2026/11/05 14:10〜（途中でカット） |
| BtoB 請求・入金消込システムの開発（全銀フォーマットの取込と自動消込）（`sys-invoice-reconcile`） | `/watch/sys-invoice-reconcile` | 8:26 | 2026/11/05 16:30〜（途中でカット） |
| 商品レビューの観点別分析 AI の開発（日本語 BERT の追加学習・観点ごとの評価）（`ai-review-analysis`） | `/watch/ai-review-analysis` | 8:18 | 2026/11/05 18:30〜（途中でカット） |
| SQL の名寄せと顧客の KPI モデル（共通の顧客 ID・表記ゆれを整える中間層）（`data-sql-modeling`） | `/watch/data-sql-modeling` | 7:16 | 2026/11/05 20:40〜（途中でカット） |
| 金属加工工場の生産計画システムの開発（設備の負荷・段取り・納期回答）（`sys-production-schedule`） | `/watch/sys-production-schedule` | 8:29 | 2026/11/06 07:00〜（途中でカット） |
| 小山弓具 公式オンラインショップ EC-CUBE 4 既存 EC サイトの機能改修（受注生産・在庫の表示と送料無料の条件）（`ec-koyama-kyugu`） | `/watch/ec-koyama-kyugu` | 7:50 | 2026/11/06 10:14〜 |
| クックパッド株式会社 WordPress おしらせ（ブログ・オウンドメディア）の構築（`wp-cookpad-media`） | `/watch/wp-cookpad-media` | 7:16 | 2026/11/06 13:12〜（途中でカット） |
| 商店街の共通ポイントカードアプリの開発（ポイント台帳・同時利用・月末精算）（`app-point-card`） | `/watch/app-point-card` | 7:44 | 2026/11/06 15:00〜（途中でカット） |
| 美術館の音声ガイド PWA の開発（オフライン再生・多言語・更新の配信）（`app-museum-guide`） | `/watch/app-museum-guide` | 8:28 | 2026/11/06 16:55〜（途中でカット） |
| コールセンター通話の文字起こし・要約・感情分析の開発（`ai-call-summary`） | `/watch/ai-call-summary` | 8:11 | 2026/11/06 19:30〜（途中でカット） |
| 最小権限のサービスアカウントと個人情報の列の制限（IAM・Secret Manager・ポリシータグ）（`data-access-pii`） | `/watch/data-access-pii` | 7:34 | 2026/11/07 07:00〜（途中でカット） |
| kachaka Online Store EC-CUBE 4 デザインリニューアル（Twig テンプレート）（`ec-kachaka-store`） | `/watch/ec-kachaka-store` | 7:46 | 2026/11/07 10:06〜 |
| クルーズ株式会社 WordPress コーポレートサイトの新規制作（`wp-crooz`） | `/watch/wp-crooz` | 6:22 | 2026/11/07 10:39〜 |
| 観光地のデジタルスタンプラリーの開発（LINE ミニアプリ・位置情報・景品の抽選）（`app-stamp-rally`） | `/watch/app-stamp-rally` | 7:10 | 2026/11/07 10:50〜（途中でカット） |
| Hanahiro ONLINE SHOP makeshop EC サイトの新規構築（`makeshop-hanahiro`） | `/watch/makeshop-hanahiro` | 5:09 | 2026/11/07 13:10〜（途中でカット） |
| Soup Stock Tokyo 公式オンラインショップ 倉庫・店舗の在庫連携（`soup-stock-tokyo`） | `/watch/soup-stock-tokyo` | 5:42 | 2026/11/07 15:41〜（途中で 16:01 へカット） |
| 配送ルート最適化システムの開発（時間指定・積載量・一方通行）（`sys-delivery-route`） | `/watch/sys-delivery-route` | 8:33 | 2026/11/07 17:30〜（途中でカット） |
| イベントチケットの先着販売 API の開発（同時購入・仮押さえ・二重決済の防止）（`sys-ticket-sales`） | `/watch/sys-ticket-sales` | 7:17 | 2026/11/07 21:30〜（途中でカット） |
| 農作業日誌アプリの開発（圃場ごとの記録・農薬の使用基準チェック・オフライン）（`app-farm-diary`） | `/watch/app-farm-diary` | 7:50 | 2026/11/08 07:30〜（途中でカット） |
| KANADEMONO for BUSINESS 法人向け見積もり・お問い合わせ機能の開発（`kanademono-business`） | `/watch/kanademono-business` | 8:57 | 2026/11/08 10:30〜 |
| Claude Code で BigQuery の SQL を書くルールとレビュー（MCP サーバー・CLAUDE.md・実行前のフック）（`data-claude-review`） | `/watch/data-claude-review` | 7:16 | 2026/11/08 10:45〜（途中でカット） |
| 整体りびるど 既存 WordPress サイトのリニューアル（`wp-ribuild-renewal`） | `/watch/wp-ribuild-renewal` | 7:43 | 2026/11/08 13:32〜 |
| 水辺荘 WordPress 教育旅行・団体予約・体験プログラムの構築（`wp-mizubeso-groups`） | `/watch/wp-mizubeso-groups` | 6:02 | 2026/11/08 15:20〜（途中でカット） |
| 建設現場の日報・写真アプリの開発（写真の向き・小黒板の合成・改ざん検知・PDF）（`app-site-report`） | `/watch/app-site-report` | 8:27 | 2026/11/08 18:30〜（途中でカット） |
| 社内ヘルプデスク AI エージェントの開発（ローカル LLM・ツール呼び出し・評価）（`ai-helpdesk-agent`） | `/watch/ai-helpdesk-agent` | 8:49 | 2026/11/08 21:00〜（途中でカット） |
| 病棟の勤務表の自動作成の開発（数理最適化・夜勤の制約・希望休）（`ai-nurse-roster`） | `/watch/ai-nurse-roster` | 7:07 | 2026/11/09 07:30〜（途中でカット） |
| ライフミール EC-CUBE 4 決済システムの構築（トークン方式のカード決済・後払いの条件・支払方法ごとのルール）（`ec-l-meal-payment`） | `/watch/ec-l-meal-payment` | 10:02 | 2026/11/09 10:12〜 |
| kintone の JavaScript カスタマイズ（見積明細の計算・税率ごとの消費税・取引先の自動入力・受注予定日のチェック）（`kintone-customize`） | `/watch/kintone-customize` | 6:51 | 2026/11/09 11:30〜（途中でカット） |
| カイロライン三鷹整体院 WordPress サイトの SEO 対策・検索順位改善（`wp-chiroline-seo`） | `/watch/wp-chiroline-seo` | 5:07 | 2026/11/09 13:20〜 |
| Lafayette 公式通販サイト makeshop アパレル EC サイトの構築・カスタマイズ（`makeshop-lafayette`） | `/watch/makeshop-lafayette` | 4:59 | 2026/11/09 15:40〜（途中でカット） |
| EC サイトのレコメンドの開発（協調フィルタリング＋埋め込み）（`ai-ec-recommend`） | `/watch/ai-ec-recommend` | 8:05 | 2026/11/09 18:30〜（途中でカット） |
| 旅館の客室在庫・料金の一元管理 API の開発（予約サイト連携・二重予約の防止）（`sys-hotel-inventory`） | `/watch/sys-hotel-inventory` | 8:12 | 2026/11/09 20:00〜（途中でカット） |
| Apps Script で法人注文メールを受注一覧に取り込み、朝のまとめを送る（Gmail・スプレッドシート・トリガー）（`data-gas-automation`） | `/watch/data-gas-automation` | 7:18 | 2026/11/10 07:00〜（途中でカット） |
| 呉竹 BtoBオンライン注文サイト EC-CUBE 4 BtoB 機能の構築（承認制の会員登録・掛率の卸価格・発注単位・掛け払い）（`ec-kuretake-btob`） | `/watch/ec-kuretake-btob` | 10:20 | 2026/11/10 10:04〜 |
| Garage（ガラージ）EC-CUBE 2 帳票・PDF・CSV のカスタマイズ（納品書・出荷 CSV・商品一括登録）（`ec-garage-forms`） | `/watch/ec-garage-forms` | 8:25 | 2026/11/10 10:20〜 |
| 中古車の買取価格査定 AI の開発（予測区間・単調性の制約・根拠の表示）（`ai-usedcar-price`） | `/watch/ai-usedcar-price` | 7:46 | 2026/11/10 11:55〜（途中でカット） |
| 株式会社ライト光機製作所 Wix 企業ホームページの新規制作（`wix-light-op`） | `/watch/wix-light-op` | 5:13 | 2026/11/10 14:05〜 |
| 稟議・承認ワークフローの開発（承認ルートの自動組み立て・同時承認の防止）（`sys-approval-workflow`） | `/watch/sys-approval-workflow` | 7:35 | 2026/11/10 16:00〜（途中でカット） |
| 物流倉庫のハンディ端末アプリの開発（GS1 バーコードの検品・ロケーション・ピッキング）（`app-warehouse-handy`） | `/watch/app-warehouse-handy` | 8:39 | 2026/11/10 17:40〜（途中でカット） |
| kintone と基幹システムの取引先の同期（REST API・1 万件を超えるレコード・差分の更新）（`kintone-api-sync`） | `/watch/kintone-api-sync` | 7:35 | 2026/11/10 19:10〜（途中でカット） |
| GMOアリーナさいたま WordPress マルチサイトのサーバー移転・新ドメイン移行準備（`wp-saitama-arena-migration`） | `/watch/wp-saitama-arena-migration` | 7:08 | 2026/11/10 22:04〜（途中でカット） |
| 契約書チェック支援の開発（条項の分割・注意する表現の検出・個人情報のマスキング）（`ai-contract-check`） | `/watch/ai-contract-check` | 7:21 | 2026/11/11 07:00〜（途中でカット） |
| CAGIANA《カジーナ》 EC-CUBE 3 から EC-CUBE 4.3 へのデータ移行（商品・会員・受注・画像・テーマ・旧 URL・本番切り替え）（`ec-cagiana-migration`） | `/watch/ec-cagiana-migration` | 8:46 | 2026/11/11 10:05〜（途中で 21:02 へカット） |
| 福岡正信自然農園 WordPress 会員制サイト・ログイン機能（`wp-f-masanobu-members`） | `/watch/wp-f-masanobu-members` | 5:47 | 2026/11/11 13:20〜 |
| クリニックの順番待ち・呼び出しアプリの開発（待ち時間の目安・不在・つながり直し）（`app-clinic-queue`） | `/watch/app-clinic-queue` | 7:13 | 2026/11/11 15:00〜（途中でカット） |
| タクシー配車アプリの開発（近い車への順番のオファー・同時承諾の防止・深夜割増）（`app-taxi-dispatch`） | `/watch/app-taxi-dispatch` | 8:40 | 2026/11/11 21:10〜（途中でカット） |
| FileMaker の見積を BigQuery へ（Data API・ポータルを外部キーを持つ子テーブルに）（`data-filemaker-sync`） | `/watch/data-filemaker-sync` | 8:46 | 2026/11/12 07:00〜（途中でカット） |
| アジアンリトリート WordPress 予約システムの導入（`wp-asianretreat-booking`） | `/watch/wp-asianretreat-booking` | 5:31 | 2026/11/12 10:12〜（途中でカット） |
| Kanro POCKeT Shopify と業務システムの連携（`kanro-pocket`） | `/watch/kanro-pocket` | 6:47 | 2026/11/12 11:20〜 |
| 飲食店のオーダー端末アプリの開発（卓の管理・飲み放題の時間・割り勘）（`app-restaurant-handy`） | `/watch/app-restaurant-handy` | 7:28 | 2026/11/12 11:35〜（途中でカット） |
| Nagomi Nature Connections Wix サービス紹介サイト・予約導線の制作（`wix-nagomi`） | `/watch/wix-nagomi` | 5:01 | 2026/11/12 14:20〜 |
| 製造ラインの外観検査（画像の異常検知）の開発（`ai-visual-inspection`） | `/watch/ai-visual-inspection` | 7:39 | 2026/11/12 16:00〜（途中でカット） |
| 工場設備の IoT モニタリングの開発（MQTT・異常検知・制御室のダッシュボード）（`sys-iot-monitor`） | `/watch/sys-iot-monitor` | 7:33 | 2026/11/12 19:30〜（途中でカット） |
| 車両の位置情報のリアルタイム処理の開発（ジオフェンスの入退場・滞在時間）（`sys-fleet-geofence`） | `/watch/sys-fleet-geofence` | 7:46 | 2026/11/12 21:45〜（途中でカット） |
| 部品トレイの個数カウント AI の開発（物体検出の学習データ作成・数え間違いの対策）（`ai-parts-counting`） | `/watch/ai-parts-counting` | 8:07 | 2026/11/13 07:00〜（途中でカット） |
| GMOアリーナさいたま WordPress 独自プラグイン開発（催事管理システムとのイベント連携）（`wp-saitama-arena-plugin`） | `/watch/wp-saitama-arena-plugin` | 8:09 | 2026/11/13 10:31〜（途中でカット） |
| kintone プラグイン「営業日で期限を入れる」（設定画面・祝日の CSV・年末年始）（`kintone-plugin`） | `/watch/kintone-plugin` | 7:17 | 2026/11/13 11:25〜（途中でカット） |
| はらいろ整骨院・へいわじま整骨院 WordPress 既存ページの修正（`wp-seikotsuin-fixes`） | `/watch/wp-seikotsuin-fixes` | 5:31 | 2026/11/13 14:06〜（途中でカット） |
| 飲食店の来客数・仕込み量の需要予測（`ai-demand-forecast`） | `/watch/ai-demand-forecast` | 8:37 | 2026/11/13 16:00〜（途中でカット） |
| 保育所の入所選考（利用調整）システムの開発（指数の計算・希望順位・きょうだい同時入所）（`sys-nursery-allocation`） | `/watch/sys-nursery-allocation` | 8:43 | 2026/11/13 20:40〜（途中でカット） |
| ビル設備の保守点検・作業指示システムの開発（定期点検の自動生成・技術者の割り当て・報告書）（`sys-facility-maintenance`） | `/watch/sys-facility-maintenance` | 7:38 | 2026/11/14 07:30〜（途中でカット） |
| kintone の見積書 PDF（pdf-lib・日本語フォントの埋め込み・添付ファイル・改ページ）（`kintone-pdf-quote`） | `/watch/kintone-pdf-quote` | 6:59 | 2026/11/14 08:30〜（途中でカット） |
| ＠ベリーネット（タックルベリー）EC-CUBE 4 店舗システムとの連携（Web API・GraphQL・WebHook）（`ec-tackleberry-api`） | `/watch/ec-tackleberry-api` | 9:47 | 2026/11/14 10:06〜（途中でカット） |
| ワイエス建装 STUDIO コーポレートサイト制作（`studio-ysk`） | `/watch/studio-ysk` | 5:25 | 2026/11/14 14:00〜 |
| カヌチャリゾート WordPress 観光 LP・多言語 AI コンシェルジュ・予約導線の構築（`wp-kanucha-lp`） | `/watch/wp-kanucha-lp` | 8:09 | 2026/11/14 15:30〜（途中でカット） |
| 習い事スクールの出欠・連絡・月謝アプリの開発（振替の空き・入会月の日割り・既読）（`app-school-manager`） | `/watch/app-school-manager` | 8:48 | 2026/11/14 17:30〜（途中でカット） |
| 野球のスコアブックアプリの開発（打席の入力・走者の進塁・打率と防御率の自動集計）（`app-baseball-score`） | `/watch/app-baseball-score` | 8:20 | 2026/11/14 18:45〜（途中でカット） |
| Dataform で SQL の変換を管理（アサーション・増分テーブル・GitHub Actions の CI）（`data-dataform`） | `/watch/data-dataform` | 7:11 | 2026/11/14 19:55〜（途中でカット） |
| データ品質の監視（件数・重複・NULL・到着の遅れ・クエリの費用）（`data-quality-watch`） | `/watch/data-quality-watch` | 7:10 | 2026/11/15 07:10〜（途中でカット） |
| 販促品直ナビ EC-CUBE 4 サーバー・セキュリティ・保守（健康診断・管理画面の防御・バックアップ・セキュリティパッチ）（`ec-chokunavi-maintenance`） | `/watch/ec-chokunavi-maintenance` | 9:36 | 2026/11/15 10:02〜 |
| マンション管理組合アプリの開発（総会の電子投票・議決権の集計・施設予約）（`app-condo-vote`） | `/watch/app-condo-vote` | 7:16 | 2026/11/15 11:25〜（途中でカット） |
| 有限会社長谷川興業 STUDIO 企業サイトの制作・リニューアル（`studio-ponpuya`） | `/watch/studio-ponpuya` | 5:03 | 2026/11/15 13:30〜 |
| 問い合わせメールの自動分類・返信下書きの開発（`ai-mail-triage`） | `/watch/ai-mail-triage` | 7:32 | 2026/11/15 15:00〜（途中でカット） |
| 後払い審査モデルの運用基盤の開発（MLflow・ドリフト監視・段階的な切り替え）（`ai-credit-mlops`） | `/watch/ai-credit-mlops` | 8:25 | 2026/11/15 16:40〜（途中でカット） |
| 取引先ファイルのイベント駆動の取り込み（Cloud Storage → Cloud Run・スキーマの検証・隔離と再処理）（`data-gcs-ingest`） | `/watch/data-gcs-ingest` | 7:30 | 2026/11/15 19:10〜（途中でカット） |

合計 104 本・約 785 分（一覧ページの「総収録時間」）。長さとチャプター時刻は `generated/timeline.json`（`npm run timeline`）。

### Shopify の動画（6 本）

| 動画 | 事例のテーマ | 主な工程 |
| --- | --- | --- |
| 日清食品グループ オンラインストア | makeshop → Shopify への移行 | makeshop の管理画面へのログイン・CSV の書き出し・変換（Shift_JIS）・商品 / 顧客のインポート・URL リダイレクト・Prestige の商品カード・ドメイン切り替え |
| GREEN BASE | テーマの選定と再設計 | テーマストア（本物）でガーデンの絞り込みと検索から Flow を選定・メタオブジェクトと商品メタフィールド・Liquid のセクション・テーマエディタの動的ソース |
| SANYO ONLINE STORE | 既存ストアの機能改善 | ストア分析・ブランドのメタフィールドと Search & Discovery の絞り込み・店舗在庫の表示（OMO）・Lighthouse（本物のレポート）で表示速度改善 |
| Soup Stock Tokyo 公式オンラインショップ | 商品・在庫の同期 | ロケーション設定・WMS の在庫を Admin GraphQL API で同期・THROTTLED の再試行・GitHub Actions（本物の画面）の定期実行と Webhook |
| KANADEMONO for BUSINESS | 見積もり・お問い合わせ機能 | 法人会員登録フォーム（App Proxy）・会社と法人カタログ・カンタン見積もり（下書き注文・見積書 PDF を Chrome の PDF ビューアで確認）・請求書・通知メール |
| Kanro POCKeT | 外部業務システムとの連携 | 受注 Webhook の署名検証・基幹への受注 CSV・在庫取り込み・出荷実績から発送済み・会員ランク / ポイントの同期・監視と再送対策 |

各社の作業工程・ログイン後の管理画面の操作・外部システム・件数や在庫数などは **工程を説明するための再現** で、実際の作業の記録ではありません。
いずれも実在の企業・サイトのため、ローカルのファイルとしてだけ使ってください（どこまでが本物かは各動画の `docs/videos/<id>.md` の「最初に確認していただきたいこと」）。

### WordPress の動画（12 本）

「WordPress制作・開発業務一覧」の業務ごとに 1 本です（一覧に 5 番はないため 12 本）。参考サイトが 2 つある業務は、主に 1 つのサイトで作業し、もう 1 つは動画の中の 2 件目の依頼か `docs/videos/<id>.md` で触れています。

| 業務（一覧の番号） | 動画（id） | 主な工程 | 主なプラグイン・ツール |
| --- | --- | --- | --- |
| 1 企業ホームページの新規制作 | クルーズ株式会社（`wp-crooz`） | wp-env・オリジナルテーマ・グローバルナビ・会社概要 / 事業紹介のテンプレート・お問い合わせ・スマホ対応 | Contact Form 7 |
| 2 既存サイトのリニューアル | 整体りびるど（`wp-ribuild-renewal`） | 現状確認・親子ページで導線整理・新テーマ・旧 URL の 301・スマホの電話予約ボタン・バックアップしてテーマ移行 | All-in-One WP Migration・Elementor |
| 3 既存ページの修正 | はらいろ整骨院・へいわじま整骨院（`wp-seikotsuin-fixes`） | 6 件の修正依頼（メニュー追加・予約リンク・フッター・説明文・診療時間・スマホ表示） | All in One SEO |
| 4 LP 制作 | Stand by Beauty Clinic（`wp-stand-by-lp`） | 構成と導線・料金表の作成・前回の LP を複製して差し替え・トップのバナー・スマホの固定予約ボタン | Duplicate Post・WP Super Cache |
| 6 WooCommerce の EC サイト | 仁秀 NINSHU（`wp-ninshu-woocommerce`） | 店舗設定・送料（5 区分・送料無料）・Stripe / 銀行振込・会員登録・CSV で 158 商品・注文ステータス | WooCommerce・WooCommerce Stripe |
| 7 お問い合わせフォーム | 京橋ウェルネスクリニック・かとう歯科（`wp-clinic-contact-form`） | フォーム作成・テーマに設置・通知 / 自動返信メール・reCAPTCHA v3・入力チェック・画像の添付 | Contact Form 7 |
| 8 ブログ・オウンドメディア | クックパッド株式会社（`wp-cookpad-media`） | 投稿タイプ「おしらせ」・カテゴリー・882 件の移行・予約投稿・記事テンプレート・一覧ページ | Advanced Custom Fields・WP-CLI |
| 9 SEO 対策 | カイロライン三鷹整体院（`wp-chiroline-seo`） | ソースで現状確認・title / description / OGP・noindex の修正・構造化データ（JSON-LD）・カテゴリーのスラッグと説明文 | SEO SIMPLE PACK（Arkhe 子テーマ） |
| 10 サーバー移転・ドメイン移行 | GMOアリーナさいたま（`wp-saitama-arena-migration`） | マルチサイトの移転（WP-CLI・rsync）・DB 移行・ロードバランサーと SSL・hosts で事前確認・DNS 切り替え・新ドメインの準備 | WP-CLI・All-in-One WP Migration（無料版はマルチサイト非対応） |
| 11 会員制サイト | 福岡正信自然農園（`wp-f-masanobu-members`） | 会員登録の項目追加・管理画面の会員情報・マイページ・卸会員グループと卸価格・権限グループと会員限定ページ | WooCommerce・B2BKing・Members |
| 12 予約システム | アジアンリトリート（`wp-asianretreat-booking`） | メニューと料金・予約枠・入力項目・通知メール・オンライン決済・予約ページ・テスト予約・予約の管理 | Booking Package |
| 13 独自プラグイン・PHP 開発 | GMOアリーナさいたま（`wp-saitama-arena-plugin`） | 外部 API クライアント・設定画面と同期ログ・本日開催のイベント（テンプレートタグ・REST API）・WP-Cron と WP-CLI・PHPCS・本番へ反映 | 独自プラグイン「Arena Events Sync」 |

- 参考サイトの入れ替え：2 番は maruyama-sekkei.com ではなく ribuild.jp を、9 番は arakidashika.com（この PC から応答がなかったため）ではなく chiroline-mitakain.com を主なサイトにしました。外した 2 サイトは各動画の docs で触れています。
- どの動画も、各社のサイトの公開ページと公開データだけを使っています（ログイン・会員登録・フォーム送信・予約はしていません）。管理画面は使い捨ての WordPress Playground のものです。
- 作業の順序・ミスとその修正・サーバーやメール・外部 API・テーマのソースコード（公開されていないため、公開中の HTML と同じ出力になるように書いたもの）は **工程を説明するための再現** です。

### EC-CUBE の動画（9 本）

「EC-CUBE」の業務一覧の 9 件に 1 本ずつです。管理画面・ショップの画面はすべて、この PC の上で動かした **本物の EC-CUBE**（EC-CUBE 4.3.1-p1、ガラージは EC-CUBE 2.25 系、移行元は EC-CUBE 3.0.18-p7。PHP は WebAssembly 版・データベースは SQLite）で、動画で打ち込むコードを実際に動かして取り込んだものです（`tools/eccube/`、手順は「EC-CUBE の動画を増やすとき」）。

| 業務（一覧の番号） | 動画（id） | 主な工程 | EC-CUBE |
| --- | --- | --- | --- |
| ① 既存 EC サイトの機能改修 | 小山弓具（`ec-koyama-kyugu`） | 受注生産の項目（エンティティ拡張・FormType 拡張）・在庫 / 納期のバッジ（Twig 拡張）・送料無料の条件（PurchaseFlow）・カートの案内（TemplateEvent）・テスト注文 | 4.3 |
| ② デザインリニューアル（Twig） | kachaka Online Store（`ec-kachaka-store`） | テンプレートの登録・ヘッダー / フッター・ブロック管理とレイアウト管理・トップと商品ページの Twig・スマートフォン表示 | 4.3 |
| ③ 決済システム | ライフミール（`ec-l-meal-payment`） | 後払いの手数料と上限・カード決済プラグイン（PaymentMethodInterface・トークン）・テスト注文と入金済み・支払方法ごとの条件（PurchaseFlow） | 4.3 |
| ④ BtoB | 呉竹 BtoB オンライン注文サイト（`ec-kuretake-btob`） | 取引先情報・承認制の会員登録・掛率の卸価格・発注単位・掛け払い（取引先のみ）・受注管理 | 4.3 |
| ⑤ データ移行 | CAGIANA《カジーナ》（`ec-cagiana-migration`） | EC-CUBE 3 のバックアップ（公式プラグイン）・データ移行プラグインで 4.3 へ・件数と旧パスワードの確認・画像とテーマ・旧 URL の 301・切り替え当日の差分移行 | 3.0.18 → 4.3 |
| ⑥ 外部システム連携 | ＠ベリーネット（`ec-tackleberry-api`） | Web API（Api42・GraphQL）・OAuth の認可・店頭在庫の反映・注文の WebHook（署名）・出荷完了の書き戻し・トークン更新と定期実行 | 4.3 |
| ⑦ EC-CUBE 専用プラグイン開発 | あみだ池大黒オンラインショップ（`ec-daikoku-plugin`） | ギフトのし（外のし・内のし・表書き・名入れ）のプラグインを一から作成・管理画面の設定・注文画面と受注管理・パッケージ化 | 4.3 |
| ⑧ 帳票・PDF・CSV | Garage（`ec-garage-forms`） | 納品書 PDF のロゴと品番の列（SC_Fpdf_Ex）・帳票の初期値と一括出力・出荷指示 CSV（CSV 出力項目設定）・商品の CSV 一括登録 | 2.25 系 |
| ⑨ サーバー・セキュリティ・保守 | 販促品直ナビ（`ec-chokunavi-maintenance`） | 健康診断とセキュリティチェック・管理画面の URL 変更と IP 制限・2 段階認証とログイン試行の制限・バックアップと復元テスト・セキュリティパッチ 4.3.1-p1 | 4.3 |

- 各ショップのデータ（ショップ名・カテゴリー・商品名・価格・画像など）は、公開ページから取り込んだものです。会員・受注は架空で、個人情報にあたる部分はぼかしています。実在のショップの管理画面・オーナーズストア・決済サービスには一切ログインしていません。
- 作業の順序・ミスとその修正（EC-CUBE で実際に起きるものを演出として配置）・本番サーバー・デプロイ・決済サービス側・外部システムは **工程を説明するための再現** です。どこまでが本物かは各動画の `docs/videos/<id>.md` にあります。
- いずれも実在の企業・サイトのため、ローカルのファイルとしてだけ使ってください。

### Wix・STUDIO・makeshop の動画（6 本・2026-11-19 追加）

| 業務 | 動画（id） | 主な工程 | 確認していただきたい点 |
| --- | --- | --- | --- |
| Wix：企業ホームページの新規制作 | 株式会社ライト光機製作所（`wix-light-op`） | ページ構成とメニュー（製品紹介・企業情報・サービス・採用・お問い合わせ）・メインビジュアル・製品とサービス・会社概要・採用とお問い合わせフォーム・モバイル調整・SEO タイトルと公開 | 2026/11/13 付けのニュースは動画の日付より後のため一覧から外しています |
| Wix：サービス紹介サイト・予約導線 | Nagomi Nature Connections（`wix-nagomi`） | サイト構成・メインビジュアルと写真・カヤック / SUP の体験プログラム・特徴 / FAQ / ブログ・予約リクエストフォームへの導線（各ページから）・スマホ対応・公開 | 単独の LP ではなく、予約導線を備えたサービス紹介型のサイトとして紹介しています。予約はリクエスト送信後にスタッフが確定する形（サイトのとおり）。Instagram・Google マップなどの埋め込みは取り込めないため畳んでいます |
| STUDIO：コーポレートサイト制作 | ワイエス建装（`studio-ysk`） | ページ構成・ヘッダーとナビ・メインビジュアル・ご挨拶・事業内容と施工写真・お知らせ（CMS）・会社情報・お問い合わせへの導線・スマホ対応・公開 | **公開中のサイトの会社情報が仮の値のまま**です（代表者「山田太郎」・電話 00-0000-0000・住所「〇〇〇10-10-10」）。動画はサイトのとおりに表示しています |
| STUDIO：企業サイトの制作・リニューアル | 有限会社長谷川興業（`studio-ponpuya`） | 既存デザイン（フォント・色）とページ構成の確認・事業案内・保有車両・採用 / メンバー / お知らせ（CMS）・レスポンシブ・リンクとお問い合わせの動作確認・公開 | Figma から実装したことは公開サイトで確認できないため、Figma の工程は入れていません。「リニューアル前」の画面は公開中のトップから 4 つのセクションを除いたもので、実際の旧サイトではありません。メンバー紹介の写真・氏名は会社が公開しているとおりです |
| MakeShop：EC サイト新規構築 | Hanahiro ONLINE SHOP（`makeshop-hanahiro`） | カテゴリ設定・商品の CSV 一括登録・トップページ（クリエイターモード）・会員登録とログイン・決済と配送（地域別送料・お届け日）・テスト注文・公開 | ショップに 2026/11/13 付けの「お客様情報の漏えい」に関するお知らせがあり、動画の日付より後で内容も機微なため、取り込みから外しています |
| MakeShop：アパレル EC の構築・カスタマイズ | Lafayette 公式通販サイト（`makeshop-lafayette`） | ブランド / アイテムのカテゴリ構成・カラー × サイズのバリエーションと SKU ごとの在庫・新着順と検索・会員（ポイント・ランク・お気に入り・再入荷通知）・カートと送料・販売開始日時の予約 | API 連携・外部システムとの在庫同期は公開サイトで確認できないため入れていません。SKU コード・在庫数・ランク 2〜4 の名前と率は再現の値です |

- 各サイト・ショップの画面（PC / スマホ）は 2026/11/19 に公開ページから取り込んだ本物です。エディタ・管理画面（ログイン後）は、ログインが必要なため各サービスのロゴ・ファビコン・色を使った再現です。
- 実在のサイトでフォームの送信・予約・カート・ログイン・会員登録は一切していません（ボタンはマウスを乗せるだけ・テスト注文は再現の管理画面の中だけ）。
- 作業の順序・ミスとその修正は工程を説明するための演出です。どこまでが本物かは各動画の `docs/videos/<id>.md` にあります。
- いずれも実在の企業・サイトのため、ローカルのファイルとしてだけ使ってください。

### 観光・予約システムの動画（3 本・2026-11-22 追加）

いずれも LP とシステムの実装のうち、**工程の一部**（5〜10 分）だけを収録しています（全体は長くなるため）。3 本とも **サイトのアドレスをぼかしています**（動画の中のアドレスバー・入力中の URL・メールやファイルの本文など、サイトのアドレスが出るところすべて。一覧ページでも、詳細とショーリールのアドレスを伏せ字にしてぼかします：`content/videos.ts` の `blurUrl: true`）。

| 業務 | 動画（id） | 収録した工程 | 確認していただきたい点 |
| --- | --- | --- | --- |
| マリンツアー・予約・参加者管理 | maru earth（`wp-maruearth-booking`） | 予約データの設計（Airtable）・残席チェック（MW WP Form のルールを独自プラグインで）・Make の自動連携・テスト予約と参加者登録・確認メール・カード登録（Stripe）・安全問診（Tally）・空席と二重予約の防止・キャンセル | Airtable・Make・Stripe・Tally・Gmail の画面は再現（ログインが必要なため）。公開サイトでこれらを使っているかは公開ページからは確認できないため、ご依頼の仕様どおりに構成しています |
| 教育旅行・団体予約・体験プログラム | 水辺荘（`wp-mizubeso-groups`） | 教育旅行専用の予約フォームとグループ料金・団体代表者の名簿（CSV）の一括登録・参加者全員の安全問診と LINE 連絡・ガイドと機材の割り当て・団体別の予約台帳とレポート | 団体予約フォームのページは公開サイトにないため、公開サイトの /contact/ のデザインで再現しています。料金・割引の条件・在庫は動画用の値。学校・生徒・引率者はすべて架空で、氏名などはぼかしています |
| 一般旅行・訪沖旅行・観光 LP | カヌチャリゾート（`wp-kanucha-lp`） | 英語・繁體中文 LP に多言語の AI コンシェルジュ（WordPress プラグイン）：LP の Q&A と季節のアクティビティを元にしたおすすめ・空き状況・訪問者の言語での予約ページへの誘導・LINE 友だち割引 10% | 所在地は沖縄本島北部・名護市です（ご依頼の一覧の「宮古島」は使っていません）。AI の回答・空き状況・LINE の管理画面は再現。日本語サイトのトップは 11/17 付けのお知らせがあるため取り込んでいません |

- WordPress の管理画面は WordPress Playground で動画のプラグインを実際に動かして取り込んだ本物、公開サイトは 2026/11/22 に取り込んだ本物です（動画の日付より後のお知らせは外しています）。
- 実在のサイト・予約サービス（RESERVA・asoview・カヌチャの予約サイト）で予約・送信・ログインは一切していません。
- いずれも実在の企業・サイトのため、ローカルのファイルとしてだけ使ってください。

### システム開発・モバイルアプリ・AI の動画（20 本・2026-11-26 追加）

システム開発 7 本・モバイルアプリ 6 本・AI 7 本の **自主開発** のプロジェクトです（依頼主・公開サイトはありません）。どの動画も 7〜9 分で、プロジェクトの **核心の部分を実際に開発して動かすところ**（コードを書く → テスト → アプリを動かして確認 → 見つかった問題を直す）を収録しています。一覧ページでは取引先の欄に「自主開発（○○向け）」とだけ表示し、サイトのアドレスはありません（`content/videos.ts` の `url: ''`。ショーリールのアドレス欄は `localhost`）。

| 区分：業務 | 動画（id） | 開発して動かしたもの | 本物と再現 |
| --- | --- | --- | --- |
| システム開発：美容室チェーンの予約・顧客管理 | SALON DEMO（`sys-salon-booking`） | 予約ルールとテーブル設計・空き枠の計算と単体テスト・予約 API（トランザクション）と予約画面・スタッフ画面・同時予約のテストと排他制約（23P01 → 409） | 店・お客様は架空（お客様の名前・電話番号と PC のアドレスはぼかし）。コード・ターミナルの出力・アプリの画面はすべて実際に動かしたもの。同時予約の重複は PGlite を pglite-server 経由で使い、実際に起きたもの |
| システム開発：食品卸の在庫・発注 | stock-order（`sys-inventory-order`） | 出荷実績（直近 8 週の営業日）から安全在庫と発注点・賞味期限の早いロットから引き当て（FEFO・最低残存日数）・発注提案の画面・仕入先ごとの発注書 PDF（pdf-lib＋subset-font）・node:test 14 件と型チェック | 会社・商品・数字は架空（サンプル食材卸ほか）。コード・テスト・SQL・ターミナルの出力・画面・PDF は Node.js 22 / PGlite で実際に動かしたもの。アプリの日付は環境変数で動画の日に固定 |
| システム開発：介護事業所の勤怠・給与 | care-attendance（`sys-attendance-payroll`） | 打刻から労働時間（法定の休憩）・時間外（1 日 8 時間・週 40 時間）・深夜・法定休日、割増（25%・月 60 時間超 50%・深夜 25%・休日 35%）、日をまたぐ夜勤は始業日の勤務、端数は月の合計だけ、36 協定の上限チェック、月次の勤怠画面、給与ソフト用 CSV・node:test 15 件 | 事業所・職員・打刻は架空（職員の氏名はぼかし）。コード・テスト・ターミナルの出力・画面・CSV は実際に動かしたもの。1 か月単位の変形労働時間制・有給休暇・基本給は対象外（docs に明記） |
| システム開発：BtoB の請求・入金消込 | invoice-reconcile（`sys-invoice-reconcile`） | 全銀協フォーマットの振込入金通知の取り込み（固定長 200 バイト・Shift_JIS）・振込名義の正規化と名寄せ・請求との自動消込（一致・振込手数料の差引・まとめ払い・一部入金・過入金）・確認画面・仕訳 CSV・node:test | コード・ターミナルの出力・確認画面・CSV はすべて実際に動かしたもの。入金ファイルは全銀協フォーマットで作ったサンプル（銀行・会社・金額は架空）。ネットバンキングの画面は出していない。架空の口座番号を含むヘッダー行はぼかし |
| システム開発：配送ルートの最適化 | route-planner（`sys-delivery-route`） | 架空の町の道路網（川と橋・一方通行）からダイクストラ法で 73 × 73 の走行時間・距離の表、時間指定・積載量・戻る時刻を守る時刻表、挿入法の初期解と 2-opt・移動の局所探索、地図（SVG）と車ごとの順番の配車画面、node:test 8 件 | 町・注文・数字は架空。コード・テスト・計算結果・ターミナルの出力・画面は Node.js 22 / PGlite で実際に動かしたもの。improve.test.ts の入力場面は省略（カットの後に表示） |
| システム開発：稟議・承認ワークフロー | RINGI DEMO（`sys-approval-workflow`） | 稟議規程どおりの承認ルートの組み立て（金額・種類・申請者・不在の代理・合議）と単体テスト、申請／承認／差し戻し／却下の API（トランザクション・監査ログ・通知の記録）、承認ルートが出る申請画面と承認画面、同時承認のテストと楽観的ロック（version・409） | 会社・社員・申請は架空（サンプル精工）。コード・ターミナルの出力・アプリの画面はすべて実際に動かしたもの。アプリの時計は開発用の設定で動画の時刻に合わせた。メール・Teams の配信は出していない。PC のアドレスはぼかし |
| システム開発：工場設備の IoT 監視 | plant-monitor（`sys-iot-monitor`） | MQTT ブローカー（aedes）で 6 台 × 振動・温度・電流を 1 秒ごとに受信、PostgreSQL（PGlite）へまとめて保存、指数移動平均の z スコア・ヒステリシス・クールダウン・正常時の基準からのずれで異常検知、最小〜最大の帯のグラフ、制御室のダッシュボード（WebSocket）と設備ごとのグラフ、node:test 5 件 | 工場・設備・値は架空。センサーはシミュレーター（作りものの値）だが、ブローカー・保存・検知・画面は実際に動かしたもの。判定の書き換えとテストの追加はカットの後に表示、出力の速さは演出 |
| モバイル：テイクアウト注文 | もちかえり（`app-takeout-order`） | Expo（React Native）の注文アプリ（メニュー・オプション・カート・受け取り枠・注文の状況）、Node.js の注文 API（node:sqlite・枠の残りをトランザクションで確認）と WebSocket、店舗の注文ボード、共有のカート計算（税込・軽減税率 8%）と node:test | 店名と注文は架空（ボードのお客様の名前・電話番号はぼかし）。アプリとボードの画面は react-native-web で実際に描画・操作したもの。Expo/Metro の出力・エミュレーターの枠・プッシュ通知の配信は再現 |
| モバイル：フィットネスジムの会員アプリ | FIT DEMO（`app-gym-member`） | Expo（React Native）の会員アプリ（サンプルジム 北町店）：30 秒ごとに変わる署名つき会員証 QR（受付端末からサーバーが署名・期限・使い回しを確認）、館内の人数と時間ごとの混雑、推定 1RM のグラフ、電波がないときの記録の同期（端末の id とサーバーの upsert で二重登録なし）。Node.js（node:sqlite・SSE）・受付端末の Web 画面・node:test | ジムと会員は架空（名前はサンプル名、受付端末の会員名はぼかし）。アプリと受付端末の画面は react-native-web で実際に描画・操作したもの。受付のカメラ・機内モード・Expo/Metro の出力・エミュレーターの枠は再現 |
| モバイル：商店街の共通ポイントカード | ひだまりポイント（`app-point-card`） | Expo（React Native）の会員アプリ（残高・会員 QR・失効予定・履歴）、加盟店のレジ（Web）、Node.js の API とポイント台帳（PGlite：付与・利用・失効の行と期限つきロット・期限の近い順に利用・同時利用はトランザクション＋FOR UPDATE）、事務局の月末精算、node:test | 商店街・店・会員は架空。コード・テスト・サーバーと race の出力・アプリ（react-native-web）とレジ・精算の画面は本物。Expo/Metro の出力・エミュレーターの枠・QR 読み取り機の入力は再現 |
| モバイル：建設現場の日報・写真 | 現場日報（`app-site-report`） | Expo（React Native）の日報アプリ（天候・作業員・作業内容・写真ごとの小黒板・圏外は端末に保存して後で送信）、サーバーでの写真の加工（jpeg-js・EXIF の向きの補正・1600 px に縮小・小黒板を resvg（WebAssembly）で描いて合成・piexifjs・SHA-256 の改ざん検知）、事務所の画面、pdf-lib＋subset-font の日報 PDF、node:test | 会社・現場・写真（描いたもの）は架空。コード・テスト・サーバーと reprocess の出力・写真の加工・アプリ（react-native-web）と事務所の画面・PDF は本物。改ざん検知は独自の簡易な方式（国交省・J-COMSIA の仕様への準拠はうたっていない）。Expo/Metro の出力・エミュレーターの枠・写真の選択画面・機内モードは再現 |
| モバイル：クリニックの順番待ち | ヨンダラ（`app-clinic-queue`） | Expo（React Native）の順番待ちアプリ（診療科を選んで受付・前の人数と待ち時間の目安・順番・呼出・電波が戻ったら追いつく）、Node.js の API（node:sqlite・状態の移り方・WebSocket の seq と hello/since・「あと 3 人」の通知）、受付・スタッフの画面と待合室の表示（受付番号だけ）、共有パッケージ（目安・不在の戻し位置）と node:test | クリニックと患者さんは架空（スタッフ画面の患者さんの名前はぼかし）。アプリと受付・待合室の画面は react-native-web／実際のページで描画・操作したもの。Expo/Metro の出力・エミュレーターの枠・機内モード・通知の配信は再現 |
| モバイル：習い事スクールの出欠・連絡・月謝 | かよいノート（`app-school-manager`） | Expo（React Native）の保護者アプリ（子どもごとの予定・欠席連絡 → 期限つきの振替券・空きのあるクラスへの振替・連絡帳・月謝の明細）、Node.js の API（node:sqlite・空きを確かめてから予約）、受付の画面（1 週間の出欠と空き・保護者ごとの既読・月謝と会計ソフト用 CSV）、共有ルール（入会月の日割り・兄弟姉妹割引・内消費税・振替の期限と空き）と node:test | スクールと家庭は架空（受付の画面の家庭・保護者の名前はぼかし）。アプリと受付の画面は react-native-web／実際のページで描画・操作したもの、CSV はサーバーの出力。Expo/Metro の出力・エミュレーターの枠・CSV を開く操作は再現 |
| AI：社内ナレッジ RAG | 社内ナレッジ RAG（`ai-rag-knowledge`） | 規程（就業規則・経費精算規程・IT 利用ガイド）のチャンク分割、ブラウザー内の埋め込み（multilingual-e5-small・transformers.js / WebAssembly）とベクトル検索、よくある質問 31 問の評価（Hit@3・MRR）と改善、根拠の抜粋だけを使う回答、根拠つきのチャット画面と規程にない質問の判定 | 規程・質問は架空。コード・評価・検索結果と類似度・チャット画面・DevTools のネットワーク（answer の行を除く）は本物。LLM の回答文は再現（API キーがないため。送る内容とコードは本物） |
| AI：領収書の OCR と仕訳 | receipt-journal（`ai-receipt-ocr`） | tesseract.js（日本語・WebAssembly）の OCR、写真の前処理（切り出し・傾き補正・二値化）、取引先・日付（和暦も）・合計・税率ごとの金額と消費税・登録番号（検査用数字）の抽出、勘定科目の候補と仕訳・CSV、確認画面 | 店・会社・登録番号・金額は架空（登録番号は実在しない番号、住所は実在しない市）。サンプル画像は描いたものを実際に OCR した結果。コード・OCR とテストの出力・確認画面は本物 |
| AI：通話の文字起こし・要約・感情分析 | 通話レビュー（`ai-call-summary`） | 通話録音（8 kHz・ステレオ・μ-law）→ Whisper の文字起こし（transformers.js をヘッドレス Chrome の WebAssembly で・発話の区間ごと）、モデルの大きさの比較（文字誤り率と処理時間）、くり返しの対策、個人情報のマスク、発話ごとの感情とエスカレーションの判定、要約（LLM）、品質管理の画面 | 通話は架空の台本をこの PC で音声合成（Kokoro-82M）したテスト用の録音（名前・電話番号などはぼかし）。コード・文字起こし・評価・テスト・画面は実際に動かしたもの。LLM の要約文は再現。感情モデルの弱さ・聞き違いも docs に明記 |
| AI：EC サイトのレコメンド | サンプル雑貨店のレコメンド（`ai-ec-recommend`） | 商品どうしの協調フィルタリング（同じセッションで一緒に見られた・買われた回数・コサイン類似度）、商品説明の埋め込み（multilingual-e5-small・transformers.js をヘッドレス Chrome の WebAssembly で）で新商品と足りない枠を埋めるハイブリッド、最後の 2 週間でのオフライン評価（Recall@10・NDCG@10・カバレッジ・人気上位の割合を人気順と比較）、商品ページの 2 つの枠と表示のルール（在庫切れ・購入済みの道具）・node:test | 店・商品・会員・ログは架空（商品画像は仮の SVG）。コード・データ・テスト・評価・埋め込み・商品ページはすべて実際に動かしたもの |
| AI：製造ラインの外観検査（画像の異常検知） | 外観検査ステーション（`ai-visual-inspection`） | アルミキャップ上面の合成画像（学習用の良品・ラインのカメラの良品・検証用・テスト用）、DINOv2-small（transformers.js・WebAssembly）で 16×16 マスの特徴、位置合わせ（赤い印・外を塗りつぶし）、PatchCore の考え方で同じ位置の良品のマスとの距離（異常度・ヒートマップ）、検証用で決めたしきい値とテスト用での評価、ブラウザーの中で判定する検査ステーションの画面、node:test | 工場と製品は架空、製品の画像はスクリプトが描いた合成画像。コード・テスト・特徴と評価の出力・ステーションの判定は実際に動かしたもの。ラインのカメラはシミュレーター（画像を 3 秒ごとに送る） |
| AI：飲食店の需要予測 | prep-forecast（`ai-demand-forecast`） | 2 年分の POS の日報（架空）から曜日・祝日（@holiday-jp/holiday_jp）・天気・イベント・給料日の特徴量、品目ごとのリッジ回帰と同じ曜日のベースライン、13 回のローリング評価（WAPE）、仕込み量と発注の提案・ダッシュボード | 店・メニュー・天気・イベントは架空。コード・評価・予測・ダッシュボードの画面は本物。モデルの限界（架空のデータ・天気予報への依存・新メニューなど）を動画と docs に明記 |
| AI：問い合わせメールの分類 | 問い合わせメールの自動分類（`ai-mail-triage`） | 受信メール（.eml）の読み込み、埋め込み（multilingual-e5-small）と JavaScript で学習した分類器、混同行列と確からしさのしきい値（0.55 未満は人が確認）、期限・注文番号の抽出と優先度、受信箱の仕分け画面と返信の下書き | メール・差出人・注文は架空（差出人の名前とアドレスはぼかし）。学習・評価・分類の結果・受信箱の画面は本物。返信の下書きの文面（LLM）は再現。メールサーバーにはつないでいない |

- コードはプロジェクトの外の作業フォルダー（`../movie-work/<id>/`。動画の中では `C:\dev\<名前>` と表示）で実際に書いて動かしたもので、動画で入力するコードは実際に動いたファイルと同じです（`npm run verify` が照合）。テスト・ターミナルの出力・サーバーのログ・SQL の結果・アプリの画面（DOM と CSS）・PDF・CSV は、実際に動かした結果を記録して再生しています（`tools/snapshots/<id>/`）。
- 使ったのは Node.js 22・Chrome・このリポジトリにもともとある sharp と、そのまま動く JavaScript / WebAssembly のライブラリだけです（PGlite・node:sqlite・transformers.js・tesseract.js・pdf-lib・esbuild-wasm・react-native-web など。新しいネイティブのバイナリ・Android SDK・Python は入れていません）。AI のモデル（埋め込み・OCR・分類・音声認識・画像の特徴）もこの PC で実際に動かした結果です。
- 再現のもの：LLM の回答文（API キーがないため。送る内容とコードは本物）、エミュレーターの枠と Android の部品・Expo / Metro の出力、プッシュ通知の配信・カメラ・機内モードなど端末側の操作、ウィンドウの枠・時計・出力の速さ。ログインが必要なクラウドの管理画面は出していません。アプリの「今日」は開発用の設定で動画の日付に合わせています（各 docs に明記）。
- 会社・店・人・データはすべて架空です。店名・アプリ名は Web で検索して同じ名前の実在の店・サービスがないことを確かめ、似た名前の実在の店が見つかったものは「SALON DEMO」「FIT DEMO」のようなサンプル名にしました。架空でも人の名前・電話番号など個人情報に見えるものはぼかしています。
- 画面上の日付は 2026/11/01〜11/15 で、同じ日のほかの動画と時間が重ならないようにしています。どこまでが本物かは各動画の `docs/videos/<id>.md` にあります。

### システム開発・モバイルアプリ・AI の動画 第 2 弾（さまざまなスタック・30 本・2026-11-28 追加）

第 1 弾の 20 本（Node.js / TypeScript・React Native（Expo）・transformers.js）に続いて、**さまざまなスタック** で作った自主開発のプロジェクトです（システム開発 10 本・モバイルアプリ 10 本・AI 10 本）。1 本ずつ違うスタックと業務を選び、7〜9 分で **核心の部分を実際に開発して動かすところ** を収録しています。一覧ページでは分野 → スタックで絞り込めます（「動画の分類と絞り込み」）。

| 区分：業務 | 動画（id） | 開発して動かしたもの | 本物と再現 |
| --- | --- | --- | --- |
| システム開発：賃貸管理の退去精算 | 退去精算 DEMO（`sys-rent-settlement`） | Laravel 13 の Eloquent のモデルとマイグレーション（物件・部屋・入居者・契約・退去・原状回復の項目）、退去月の家賃の日割り（月の実日数か 30 日）、国交省「原状回復をめぐるトラブルとガイドライン」の考え方による借主の負担（故意・過失だけ・耐用年数と経過月数・過ぎたら 1 円）、非課税の家賃と消費税 10% の工事費を分けた敷金の精算、Blade の管理画面（立会いの項目の入力）、dompdf と日本語フォントの精算書 PDF、Pest 12 件 | 管理会社・物件・入居者・金額は架空（入居者名はぼかし）。PHP はこの PC では WebAssembly 版（php-wasm）で、Composer も php-wasm の中で実行。コード・テスト・ターミナルの出力・画面・PDF は実際に動かしたもの。artisan serve の表示はリクエストの実際のログを同じ形式で出したもの |
| システム開発：フランチャイズ本部と加盟店の売上報告 | からあげ みほん 売上報告（`sys-franchise-report`） | NestJS 12 の GraphQL API（コードファースト・Apollo）、PostgreSQL の行レベルセキュリティ（本部・SV・オーナー・店長ごとに見える店舗）とアプリ用のロール、@Roles のガード、日報 → 月次の締め → ロイヤリティ（4%・最低 80,000 円・開店月は日割り・円未満切り捨て）→ 加盟店ごとの請求書（消費税は請求書ごとに 1 回）、DataLoader（SQL 37 本 → 4 本）、締めた月を断るトリガー、Vitest の e2e テスト 11 件・単体テスト 5 件、確認用の画面 | チェーン・加盟店・店舗・数字は架空（名前は検索済み）。コード・テスト・ターミナルの出力・画面は NestJS 12 / PGlite（pglite-server）で実際に動かしたもの。ログの日時は動画の日に置き換え、アプリの時計は開発用の設定で動画の時刻に合わせた |
| システム開発：図書館の予約・貸出 | 図書館の予約・貸出システム（`sys-library-reserve`） | Django 6.1（Python 3.12）の予約・貸出：書誌ごとの予約の待ち行列（予約日時の順）、返却 → 先頭の予約へ（受取館なら取り置き・違えば回送・予約がなければ所蔵館へ）、館ごとの休館日から数える取り置き期限（開館日で 7 日目）、日次処理（期限切れ → 次の予約へ）、延滞中は貸出しない・10 冊まで、職員の業務画面（Django 管理画面＋カウンター）と利用者のマイページ、自動返却機の API、同時の返却の排他（@transaction.atomic＋select_for_update）、Django のテスト 12 件 | 自主開発・図書館・本・利用者は架空。コード・テスト・ターミナルの出力・管理画面とマイページは実際に動かしたもの（PostgreSQL は PGlite を pglite-server で、psycopg 3 で接続。同時の返却は開発サーバーへの本物の同時リクエスト）。ログの日時と作業フォルダーのパスは動画に合わせて表示、利用者の名前と番号はぼかし |
| システム開発：BtoB 受発注データ連携 | BtoB 受発注データ連携バッチ edi-batch（`sys-edi-batch`） | Spring Batch のジョブ（受信の記録 → 1 行ずつ確認して登録・100 行ごとにコミット → 受注確認とエラー行のレポート）、取引先ごとの形式（CSV・UTF-8／固定長 128 バイト・MS932 をバイト単位で）、JAN のチェックデジット・品番の変換・営業日カレンダーで数えるリードタイム、SHA-256 と一意キーで二重の取込を防ぎ止まったジョブは続きから再開、Thymeleaf の管理画面、Flyway、JUnit 6 と spring-batch-test | コード・テスト・ターミナルの出力・管理画面・出力ファイルは実際に動かしたもの（PostgreSQL は PGlite を pglite-server で使用、取引先・商品・発注は架空）。ログと実行履歴の時刻は動画の時刻にずらした。Shift_JIS のファイルは VS Code で Shift JIS として開いた表示 |
| システム開発：金属加工工場の生産計画 | 生産計画 FACTORY PLAN DEMO（`sys-production-schedule`） | .NET 10 のソリューション（C#）：品目の工程・設備の稼働カレンダー（休憩・残業・休日・土曜出勤）・直前の品目で決まる段取り時間を EF Core（SQLite）に持ち、納期順・前詰めの有限能力スケジューリング（旋盤 2 台は早く終わる方）、Blazor Server の SVG ガントチャート・設備の日ごとの負荷・納期遅れ、計画と同じ規則でほかの注文を遅らせない納期回答、xUnit 12 件 | 自主開発・工場・品目・注文は架空。コード・テスト・dotnet の出力（ef・test・run と Ctrl+C）・アプリの画面（Blazor の DOM と SVG）は本物。Windows・VS Code・Chrome の枠、入力の途中経過、品目のドロップダウンは再現 |
| システム開発：イベントチケットの先着販売 | TICKET DEMO（`sys-ticket-sales`） | Go の先着販売 API（net/http・pgx）：席種ごとの在庫（指定席は席ごと・自由席は枚数）、10 分の仮押さえ、1 人 4 枚、Idempotency-Key、決済のモック「サンプルペイ」の署名つき通知（HMAC）での確定と発券、期限切れを解放する goroutine、購入画面・運営画面、1,000 人の負荷テスト、go test | 自主開発・公演と買い手は架空。コード・テスト・ターミナルの出力・負荷テストの結果・購入画面・運営画面・サンプルペイの画面は実際に動かしたもの（PostgreSQL は PGlite を pglite-server で使用）。サーバーの Ctrl+C の後のプロンプトとコマンドの待ち時間は再現・短縮、アプリの時計は開発用の設定で動画の時刻に合わせた |
| システム開発：旅館の客室在庫・料金 | 旅館の客室在庫・料金の一元管理 API（`sys-hotel-inventory`） | FastAPI（Python 3.12）と SQLAlchemy 2 の API：客室タイプ × 日付の在庫、料金（平日・休前日・特定日 × 人数・連泊割）、予約サイト 2 つ（架空）の Webhook（HMAC 署名・サイトごとの形の変換・再送は 1 回だけ）、全泊か 0 泊かの在庫の押さえ（条件つき UPDATE）、変更は差分・取消、outbox とワーカーで残室を各サイトへ（503 は待って再送）、管理画面（Jinja2 ＋ HTMX）、pytest 16 件（同時の再送・最後の 1 室） | 自主開発・旅館・予約サイト・お客様は架空。コード・テスト・ターミナルの出力・管理画面は実際に動かしたもの（PostgreSQL は PGlite を pglite-server で、psycopg 3 で接続。再送は開発サーバーへの本物の同時リクエスト）。開発サーバーの Ctrl+C は取り込みのツールから uvicorn の終了処理を呼んだもの、作業フォルダーのパスは動画に合わせて表示、お客様の名前はぼかし |
| システム開発：車両の位置情報とジオフェンス | FLEET DEMO（`sys-fleet-geofence`） | Rust のワークスペース：判定の中心（多角形の内外・rstar の R-tree・車両ごとの入場と退場・滞在時間・境界の揺れのヒステリシス・端末の時刻の順の判定）、Axum のサーバー（WebSocket で 1 件ずつ・HTTP でまとめて・tokio-postgres で記録・/ws/live で画面へ）、車両 8 台のシミュレーター、SVG の運行管理の画面、cargo test とベンチマーク | 自主開発・地区・敷地・車両の動きは架空・合成。コード・テスト・ベンチマーク・ターミナルの出力・地図の画面は実際に動かしたもの（PostgreSQL は PGlite を pglite-server で使用）。サーバーの Ctrl+C の後のプロンプトとコマンドの待ち時間は再現・短縮、地図は取り込んだ時点の画面を切り替えて表示 |
| システム開発：保育所の入所選考（利用調整） | 保育所の利用調整 DEMO（`sys-nursery-allocation`） | 架空のサンプル市の基準による基準指数（保護者ごと・父母の合計）と調整指数、同点時の優先順位（合計 → 基準 → ひとり親 → きょうだい在園 → 所得割額 → 受付番号）、4 月 1 日の年齢のクラス、指数優先・希望順の利用調整ときょうだい同時入所（全員か、誰も入らないか）、Nuxt 4 の担当課の画面（申込と指数・選考結果・内定通知書の印刷画面）、Drizzle ORM と PostgreSQL（PGlite を pglite-server で）、Vitest 11 件 | 市・園・世帯・子どもと利用調整基準は架空（実在の自治体の基準ではない。子どもの名前はぼかし）。コード・テスト・ターミナルの出力・画面は実際に動かしたもの。通知書の日付は開発用に固定した今日 |
| システム開発：ビル設備の保守点検・作業指示 | 点検・作業指示（`sys-facility-maintenance`） | Ruby on Rails 8.1（Ruby 4.0・SQLite）：ビル・設備・点検計画（月次・年次・消防用設備等の機器点検 6 か月／総合点検 1 年）と点検日の計算、毎朝 6 時に 30 日ぶんの作業指示をつくる Solid Queue の定期ジョブ、資格・担当地区・休み・1 日の上限での技術者の割り当て、事務所の作業指示の画面、技術者のスマホからの報告（結果・メモ・使った部品）を事務所とお客様の画面へ送る Turbo Streams、Prawn と BIZ UDPゴシックの点検報告書（PDF）、Minitest 9 件 | 会社・お客様・ビル・技術者は架空（技術者の名前はぼかし）。コード・テスト・ジョブとサーバーのログ・画面（開発サーバーをヘッドレス Chrome で操作、報告は本物のフォームの送信と Action Cable での配信）・PDF は本物。技術者のスマホの枠と Chrome のツールバーは再現。サーバーのログの日時・PC 名・パスとポートは表示を置き換え |
| モバイル：安否確認（企業の総務・BCP） | 安否確認アプリ ANPI DEMO（`app-safety-check`） | Kotlin Multiplatform の共通のロジック（震度の enum・拠点の地域で始める条件・部署の木の集計・30 分ごと 3 回の再通知）と JVM のテスト、Ktor のサーバー（気象庁の防災情報 XML の受信・アプリの API・管理画面への WebSocket のライブ集計）、Compose Multiplatform の社員のアプリ（無事・軽傷・重傷、出社、コメント、回答の変更） | コード・テスト・ターミナルの出力・管理画面・アプリの画面（Compose がデスクトップのテスト実行で実際のコードから描いたもの）は実際に動かしたもの。地震の情報は気象庁のサンプル電文（出典：気象庁・公共データ利用規約 第1.0版）。会社・社員は架空。エミュレーターの枠・通知の配信は再現、再通知はサーバーの開発用の時計を進めて確認 |
| モバイル：保険代理店の営業支援 | ほけん訪問ノート（`app-insurance-visit`） | Ionic 9・Angular 22（シグナル）・Capacitor 8 のアプリ（お客さま一覧・家族と訪問の記録・必要保障額のグラフ・見積もり・手書きの署名）、必要保障額（遺族の生活費＋教育費＋住居費 − 遺族年金 − 貯蓄）・保険年齢（契約日の満年齢・端数が 6 か月を超えたら 1 歳）・架空の料率表の保険料（銭で計算・1 円未満切り捨て）、canvas の署名（devicePixelRatio）、pdf-lib＋harfbuzz（WebAssembly）で使う文字だけの日本語フォントの確認書 PDF、Capacitor Preferences / Filesystem で端末に保存、Vitest 15 件 | 保険会社「みほん生命」・料率・お客さまは架空（見本用の名前のため、ぼかしなし）。コード・テスト・ng serve の出力・アプリの画面（Web ビルドをヘッドレス Chrome で Pixel 8 の大きさ・密度 2.625 で描画し、Shadow DOM ごと取り込み）・署名の線・PDF は本物。エミュレーターの枠と Android の部品、署名の線が出ていく動きは再現（Capacitor のネイティブのシェルはビルドしていない） |
| モバイル：美術館・博物館の音声ガイド | サンプル美術館 音声ガイド（`app-museum-guide`） | PWA（SvelteKit 2・Svelte 5・adapter-static）の音声ガイド（展示番号のテンキー・日本語／English／中文・「続きから」・保存データ）、サービスワーカー（アプリ本体は版ごとに保存・音声は聞いたとき／「オフライン用に保存」で保存・Range には 206・古い版の削除・「更新」で skipWaiting）、ホーム画面に追加、Kokoro-82M でこの PC の中で合成した 3 か国語の音声、Vitest と Playwright（本番のビルドをスマホの大きさの Chrome で） | 美術館・作品・解説は架空（作品の画像はスクリプトで描いた仮の絵）。コード・テスト・ビルドの出力・アプリの画面（ビルドした PWA をヘッドレス Chrome で操作）・保存データ・音声（合成）は本物。エミュレーターの枠・Chrome のツールバーとインストールの画面・ホーム画面・スプラッシュ・機内モードは再現 |
| モバイル：観光地のデジタルスタンプラリー | みほん温泉 湯めぐりスタンプ（`app-stamp-rally`） | LINE ミニアプリ（LIFF）の Vue 3 アプリ（LIFF SDK・開発中は LIFF Mock）、位置情報のチェックイン（距離＋位置の誤差の円が半径の中・誤差が大きいときは QR を案内）、LINE のカメラ（liff.scanCodeV2）で読む期限・署名つきの QR、移動の速さのチェック、8 か所そろったら抽選（1 人 1 回・当選数の上限）、Hono（Node.js）の API・運営の集計画面と CSV、Vitest 11 件 | 温泉街・スポット・参加者は架空（座標は海上の架空の座標）。コード・テスト・API と Vite の出力・アプリの画面・集計画面・CSV は実際に動かしたもの（PGlite / pglite-server）。エミュレーターの枠と LINE の画面（ヘッダー・同意画面・QR のカメラ）、スマホの位置（Chrome の位置情報の上書き）、二度押しのタイミングは再現 |
| モバイル：農作業日誌（農業法人・農家） | のらしごと帳（`app-farm-diary`） | Flutter（Dart）の農作業日誌アプリ（圃場の一覧・作付けごとの記録・作業の記録とよく使う倍率のチップ・収穫量のグラフ fl_chart）、Riverpod、Drift（SQLite・Web は sqlite3.wasm）で電波がなくても保存、防除の前の使用基準のチェック（本剤の使用回数・有効成分の総使用回数・希釈倍数・収穫前日数）、flutter test 7 件・flutter analyze | 農園・圃場・農薬と使用基準は架空。コード・テスト・解析の出力・アプリの画面（同じコードの Web ビルドをヘッドレス Chrome で実際に操作したスクリーンショット）・電波のないときの保存は本物。flutter run（Android）の出力・ホットリスタート・エミュレーターの枠・機内モードの表示は再現 |
| モバイル：物流倉庫のハンディ端末 | HANDY DEMO（`app-warehouse-handy`） | Kotlin の共通部分（スキャナーの GS1 の文字列の読み取り：]C1・]d2・]E0、(01)(10)(17)(30)…・FNC1・DD=00 は月末・世紀・チェックデジット／入荷予定とケースの突き合わせ／ロケーション移動／S 字の順路と歩く距離）と JUnit、Jetpack Compose の画面（メニュー・入荷検品・ロケーション移動・ピッキングの地図）、Room（スキャンの記録と在庫・移動は 1 つのトランザクション） | 自主開発・倉庫・商品・GTIN は架空。コード・テスト・Gradle の出力と、画面（Compose を Paparazzi＝layoutlib で状態ごとに描いた本物の描画）は本物。画面の間のタップ・スキャナー・エミュレーターの枠は再現（端末・エミュレーターでは動かしていない） |
| モバイル：タクシー配車（地域のタクシー会社） | みほんタクシー（`app-taxi-dispatch`） | Flutter（Dart）の乗客アプリ（架空の町の地図・乗る場所と行き先・運賃の目安・配車の状況・到着の運賃）とドライバーアプリ（15 秒のオファー・受ける／見送る・迎車と実車）を BLoC で、Dart の配車サーバー（shelf・WebSocket・近い空車から 1 台ずつ・15 秒で次の車へ・確定は 1 台だけ）、架空の運賃表と 22:00〜5:00 の区間ごとの深夜割増、dart test・flutter test | 会社・町・車・乗客・運賃表は架空。コード・テスト・サーバーのログ・2 台のスマホの画面（同じ Flutter のコードの Web ビルドをヘッドレス Chrome で実際に操作したスクリーンショット）は本物。車の位置と動きはサーバーのシミュレーター（時計は開発用に合わせて早送り）。flutter run（Android）の出力・エミュレーターの枠は再現 |
| モバイル：居酒屋・レストランのオーダー端末 | オーダー端末 ORDER HANDY DEMO（`app-restaurant-handy`） | .NET MAUI Blazor Hybrid and Web App：共通の Razor の画面（卓の一覧・注文・キッチンとドリンクの伝票の印刷プレビュー・会計と別会計・割り勘）、店のサーバー（Blazor の Web アプリ・EF Core SQLite・端末向け API）、Android の端末アプリ（MAUI・BlazorWebView・API につなぐ）、飲み放題 90 分（LO 15 分前・乾杯から）、2 台の端末の同時実行トークン、xUnit・bUnit 8 件 | 自主開発・店・メニュー・お客様は架空。コード・テスト・dotnet の出力（ef・test・run と Ctrl+C・Android のビルド）・スマホの画面（Web アプリをスマホの大きさで動かした DOM）は本物。エミュレーターの枠・Chrome のスマホ表示の帯は再現。Android の実機・エミュレーターでは動かしていない |
| モバイル：少年野球・草野球のスコアブック | スコア帳（`app-baseball-score`） | Capacitor 8・React 19・TypeScript・Vite 8 のアプリ（スコアボード・塁上の走者・結果のボタン・打撃成績・投手成績）、走者の進み方（四死球は押し出し・犠打・犠飛・3 アウト目は得点なし）、打撃成績（打数・出塁率・長打率・OPS・打点）、投手成績（投球回を 1/3 回で数える・防御率・WHIP）、入力だけを IndexedDB（idb）に保存して毎回計算し直す仕組み、Capacitor Filesystem / Share（Web ではダウンロード）の CSV、Vitest 14 件 | チーム・選手（背番号と苗字）は架空、ぼかしなし。コード・テスト・Vite の出力・アプリの画面（Web ビルドをヘッドレス Chrome で Pixel 8 の大きさ・密度 2.625 で描画）・CSV は本物。エミュレーターの枠と Android の部品は再現（Capacitor のネイティブのシェルと共有シートは動かしていない） |
| モバイル：マンション管理組合 | くみあいノート（`app-condo-vote`） | Flutter（Riverpod）の居住者アプリ（総会の議決権の事前行使・ゲストルームの予約）と理事会・管理会社の集計の画面（同じアプリの Web 版）、アプリとサーバーで共通の Dart パッケージ（議決権＝専有面積・区分所有者の数と議決権の両方で数える集計・普通決議と特別決議（定足数と出席の 3/4：改正区分所有法 31 条・39 条）・共有の住戸は議決権行使者の 1 票（40 条））、Dart のサーバー（shelf・SQLite・票は追記だけ）、dart test | 自主開発・マンションと区分所有者は架空。コード・テスト・サーバーのログ・2 台のスマホと集計の画面（Flutter の Web ビルドをヘッドレス Chrome で実際に操作したスクリーンショット）は本物。サーバーの時計は開発用の設定で動画の時刻に合わせた。flutter run の出力・エミュレーターの枠は再現 |
| AI：コールセンターの入電予測と人員計画 | 入電予測と人員計画（`ai-call-forecast`） | Prophet（Python）で日ごとの入電数（祝日と年末年始・キャンペーン・月初と月末）、平日と休日の割合で 30 分ごとに、ローリング・オリジンの検証（WAPE）、アーラン C で 80/20 に必要な人数・離席 30%・早番／朝パート／中番／遅番、FastAPI の画面、pytest | 自主開発・会社は架空、入電は合成データ。コード・学習と検証・ターミナルの出力・画面（ヘッドレス Chrome で取り込んだ DOM）は本物。サーバーの停止は取り込み用スクリプトで uvicorn 自身の終了処理を呼んだもの |
| AI：サブスクの解約予測 | サブスクの解約予測 churn-predict（`ai-churn-predict`） | 架空の動画学習サービス「まなびサンプル」の合成データ（自作のシミュレーション：熱量・視聴・問い合わせ・支払いの失敗・キャンペーンの終了・値上げ・解約ページ）から、月初ごとの特徴量（その日より前だけ・リークのテスト）、時系列の分割、ロジスティック回帰と HistGradientBoosting（scikit-learn）、PR-AUC と上位 10% の再現率、isotonic による確率の校正、SHAP の要因、期待損失 × 引き止め率 − 費用による施策の対象選び、FastAPI のダッシュボード、pytest | コード・学習と評価の数字・SHAP・ターミナルの出力・ダッシュボードは Python 3.12（pandas・scikit-learn・SHAP・FastAPI）で実際に動かしたもの。サービス・会員・データは合成で架空。プロンプトの (.venv)・インタープリターの表示・出力の間隔は再現 |
| AI：いちごの等級判定（選果場） | いちごの等級判定 AI（`ai-produce-grading`） | 合成画像（NumPy・Pillow で描いたいちご：着色・形・種・傷み・かび、1 果 4 方向）・torchvision の ResNet18 の転移学習（CPU）・果実ごと（4 枚の確率の平均）の評価・Grad-CAM・ONNX への書き出しと ONNX Runtime・選果ラインの画面（FastAPI：4 枚の判定・Grad-CAM・自信が低い果実は要確認）・pytest | 自主開発・選果場と基準は架空、いちごの画像は合成。コード・学習・評価の数字・画像・ターミナルの出力・画面は本物（PyTorch 2.6 CPU・ONNX Runtime 1.17 で実際に実行）。選果ラインのカメラ（とローラー）と VS Code の画像プレビューの部品は再現 |
| AI：商品レビューの観点別分析（化粧品・日用品の EC） | 商品レビューの観点別分析（`ai-review-analysis`） | 日本語 BERT（東北大学 bert-base-japanese-v3）を Hugging Face Transformers と PyTorch（CPU）で追加学習した 6 観点 × 肯定／否定のマルチラベル分類、キーワードのベースライン（否定の扱い）、重複をまとめた分割、観点ごとの F1 と検証で選ぶしきい値、否定の言い方のチェック、FastAPI のダッシュボード（商品 × 観点・レビュー一覧・新しいレビューの分析）、pytest | 自主開発・EC・商品・レビュー（自作 447 件）は架空。コード・CPU での学習・ターミナルの出力・ダッシュボードの画面は本物（テストの F1 は BERT 0.762・キーワード 0.764 をそのまま表示）。新しいレビューを打つ IME の表示は再現 |
| AI：社内ヘルプデスクの AI エージェント | 社内ヘルプデスク AI エージェント helpdesk-agent（`ai-helpdesk-agent`） | LangGraph の状態グラフ（router → tools → answer・回数の上限）、ローカル LLM（Qwen3-4B Q4_K_M・llama-cpp-python の OpenAI 互換サーバー・CPU 3 スレッド・JSON スキーマで縛った出力）、ツール 4 つ（有給・貸出 PC・手順書の検索・依頼）と権限・日付の検証、手順書の指示の除去、回答の番号の確認、問い合わせ 40 件の評価、FastAPI のチャット画面、pytest | 自主開発・社員と手順書は架空。回答・ツールの呼び出し・評価の数字・画面はすべてローカル LLM の実際の出力（再現した回答なし）。待ち時間はカット、アプリの「今日」は動画の日付に固定 |
| AI：病棟の勤務表の自動作成 | 病棟の勤務表の自動作成（`ai-nurse-roster`） | OR-Tools の CP-SAT（Python）で看護師 30 人 × 31 日の勤務表（夜勤 3 人とリーダー・日勤の人数・夜勤 → 明け → 休み・連続勤務 5 日まで・夜勤の回数・公休・指定休をハード制約、希望休・夜勤と土日の公平さ（最多 − 最少）・新人と指導担当を目的関数に）、11 月の最後の 5 日を固定した月またぎ、モデルとは別の検証コード、解けないときの理由（仮定 assumptions と 1 つずつ外す絞り込み）、FastAPI の勤務表の画面、pytest | 自主開発・病棟と看護師は架空、データは合成。コード・ソルバーの実行・検証・テスト・画面（ヘッドレス Chrome で取り込んだ DOM）は本物。サーバーの Ctrl+C は取り込み用スクリプトで uvicorn 自身の終了処理を呼んだもの、プルダウンの開いた状態は描いていない |
| AI：中古車の買取価格査定 | 買取査定 AI usedcar-price（`ai-usedcar-price`） | 架空の 8 車種の取引を合成したデータ（同じ車が何度も売られる）で、LightGBM が対数の価格の中央値と 10%・90% の分位点を予測、車台番号ごとの分割、Optuna（GroupKFold）、走行距離・年式の単調性の制約（査定額のモデル）、conformal で補正した 10〜90% の範囲、SHAP（pred_contrib）の根拠、FastAPI の査定画面、pytest | コード・学習・Optuna・評価の数字・テストの失敗と合格・ターミナルの出力・査定画面は Python 3.12（LightGBM・Optuna・FastAPI）で実際に動かしたもの。車種・取引は架空・合成。プロンプトの (.venv)・インタープリターの表示・出力の間隔は再現 |
| AI：契約書チェック支援（中小企業の法務・総務） | 契約書チェック支援（`ai-contract-check`） | GiNZA（spaCy）で契約書を第◯条・項・号に分割（漢数字も）、固有表現とルールで個人情報・金額を隠す、係り受けのルールで確かめる条項（損害賠償の上限なし・一方的な解除・自動更新・承諾なしの再委託・専属的合意管轄）に目印、注釈つきサンプルでの適合率・再現率、HTML のレポート、pytest | 自主開発・契約書（自作 4 通）と会社・人・住所・電話・口座は架空。法的な助言ではない。コード・ターミナルの出力・レポートの画面は本物（注釈のサンプルは小さい）。IME の表示は再現 |
| AI：部品トレイの個数カウント（組立工場） | 部品トレイの個数カウント AI（`ai-parts-counting`） | 合成画像と正解の枠の自動作成（OpenCV・NumPy で描いたボルト・ナット・ワッシャー・ばね）・OpenCV のトレイの位置合わせ・Ultralytics YOLO11n の CPU での学習・自信と NMS のしきい値を検証で選ぶ・照明のランダム化・トレイごとの数え方の評価・検品ステーションの画面（FastAPI）・pytest | 自主開発・工場と部品セットは架空、トレイの画像は合成。コード・学習・評価の数字・画像・ターミナルの出力・画面は本物（Ultralytics 8.4・PyTorch 2.6 CPU・OpenCV 5.1 で実際に実行）。ステーションのカメラと VS Code の画像プレビューの部品は再現 |
| AI：後払い審査モデルの運用（MLOps） | 後払い審査モデルの運用基盤 credit-mlops（`ai-credit-mlops`） | 学習のパイプライン（時間で分ける・MLflow に指標・監視の基準・モデルカードを記録してモデルレジストリに登録）、FastAPI の推論 API（別名 champion / challenger で読み込み・シャドー・申込者 ID のハッシュで固定したカナリア 10%）、PSI のドリフト監視と再学習のトリガー、運用の画面、pytest | 自主開発・申込者と加盟店は架空、データは合成。コード・学習・MLflow の画面（その時点のデータベースの写し）・テスト・ターミナルの出力・運用の画面は本物。MLflow の日時は動画の時計に、作業フォルダーとユーザー名は表示用に置き換え |

- **開発ツール**：Python 3.12・JDK 21（Java / Kotlin）・Go・.NET SDK・Rust・Ruby（MSYS2）・Flutter・Android SDK を、利用者の了承のうえで作業フォルダーの `../movie-work/toolchains/` にだけ展開して使いました（インストーラー・PATH・レジストリの変更なし。フォルダーを消せば元に戻ります。中身と版は `../movie-work/toolchains/README.md`）。PHP はこれまでどおり WebAssembly 版（php-wasm）だけで動かしています。
- **本物**：コード・テスト・ビルドとサーバーの出力・学習と評価の数字・アプリの画面は、すべて作業フォルダー（`../movie-work/<id>/`）で実際に動かした結果です（`tools/snapshots/<id>/` で記録して再生）。ローカル LLM の回答もこの PC で実際に生成したものです。
- **画面の取り込み方**：Web の技術で描く画面（Laravel・Django・Rails・Blazor・Ionic・Capacitor・LINE ミニアプリ・PWA など）は DOM と CSS で取り込みました。キャンバスに描く画面は、実際のコードから描いた画面のスクリーンショットです。
  - Flutter：Web 版をヘッドレス Chrome で実際に操作。
  - Jetpack Compose：Paparazzi（layoutlib）で状態ごとに描画。
  - Compose Multiplatform：デスクトップのテスト実行で描画。
- **再現**：エミュレーターの枠と OS の部品、`flutter run` などの端末への出力、LINE・ブラウザーの外側の部品、端末側の操作（カメラ・スキャナー・機内モード）、Paparazzi の画面の間のタップ。iOS ネイティブ（SwiftUI）はこの PC（Windows）ではビルドできないため対象外にしました。
- **データ**：会社・店・人・データはすべて架空・合成です（作り方は各 docs に記載）。名前は Web で検索して実在しないことを確かめました。合成データは、結果を良く見せるためには調整していません。
- **日付**：画面上の日付は 2026/11/01〜11/15 で、同じ日のほかの動画と時間帯が重ならないように確認しています（途中のカットを含めた開始から終了まで）。どこまでが本物かは各動画の `docs/videos/<id>.md` にあります。

### データ基盤の動画（自主開発・10 本・2026-12-12 追加）

架空の生活雑貨チェーン「みほん生活館」（店舗 12・オンラインストア）の **データ基盤** を作る自主開発のプロジェクトです（BigQuery・Cloud Run・Cloud Storage・Dataform・Google Apps Script・FileMaker 連携・Claude Code）。1 本ずつ業務を選び、7〜9 分で **核心の部分を実際に開発して動かし、テストと実行で見つけた 3 つのミスを直すところ** を収録しています。一覧ページでは分野「データ基盤」→ スタックで絞り込めます（「動画の分類と絞り込み」）。

| 区分：業務 | 動画（id） | 開発して動かしたもの | 本物と再現 |
| --- | --- | --- | --- |
| データ基盤：業務データの DWH | MIHON DWH DEMO（`data-bq-dwh`） | 基幹（MySQL）のダンプを CSV にして BigQuery へ読み込む Python のローダー、売上日で分割・店舗と商品でクラスタ化した集計テーブル（パーティション フィルタ必須）、レポートのクエリの dry run と費用の見積もり、基幹の日次締めとの突き合わせテスト。直したミス：MySQL のゼロ日付・時刻の帯のない DATETIME（9,487 件の日 × 店舗が合わない）・分割の列を関数で包んだ絞り込み | コード・テスト・SQL の結果は本物（ローカルの検証環境）。BigQuery Studio は再現 |
| データ基盤：毎朝のデータ連携 | MIHON ETL DEMO（`data-etl-cloudrun`） | 毎朝 5:30 に Cloud Scheduler が起動する Cloud Run ジョブ（Python）：EC 基盤の API の前日の受注と、物流会社が AWS の S3 に置く配送状況を BigQuery へ。実行ログのテーブルと失敗の通知（Slack の Webhook）。直したミス：ページ送りの最後のページの取りこぼし・再実行で二重の取り込み・ファイルがない日の「成功のふり」 | コード・テスト・出力は本物（S3 は moto、API と Slack はローカルのモック）。Cloud Run・Scheduler のコンソールは再現 |
| データ基盤：顧客の名寄せと KPI | MIHON CUSTOMER DEMO（`data-sql-modeling`） | EC の会員と店舗の会員カードを共通の顧客 ID にまとめる SQL（型と書き方をそろえる stg の層 → 名寄せ → 月次の顧客の KPI）。直したミス：古いレジの発行日の書式・半角カナや全角の電話番号の表記ゆれ・名寄せの表との結合による二重計上 | SQL とテストの結果は本物（ローカルの検証環境）。BigQuery Studio は再現 |
| データ基盤：権限と個人情報 | MIHON PLATFORM DEMO（`data-access-pii`） | 権限（誰に・どこで・どのロールを）・ポリシータグ・分析用のテーブルの SQL をリポジトリで管理し、確かめるツールとテスト。最小権限のサービスアカウント、Secret Manager、個人情報の列の制限と分析用の鍵。直したミス：取り込みに付けた管理者ロール・コードに書いたパスワード（detect-secrets で検出）・メールアドレスの SHA-256 の鍵（再識別できる） | ツールとテストの出力は本物。IAM・Secret Manager・BigQuery Studio のコンソールは再現 |
| データ基盤：AI と書く SQL のレビュー | MIHON ANALYTICS DEMO（`data-claude-review`） | Claude Code と SQL を書くリポジトリの仕組み：`CLAUDE.md` のルール、BigQuery を調べる自作の MCP サーバー（読み取り専用）、`.claude/settings.json` の許可と禁止、実行前のフック（dry run で確かめる）、レビューのスクリプト。直したミス：書き込める MCP サーバー・文字だけを見るフック・AI の書いた SQL の二重計上 | MCP サーバー・フック・テスト・レビューの出力は本物。**Claude Code の画面と返答は再現**（動かしていません） |
| データ基盤：Gmail とスプレッドシートの自動化 | MIHON GAS DEMO（`data-gas-automation`） | Apps Script：Gmail の「受注」ラベルの法人注文メールをスプレッドシートの受注一覧へ（10 分おき）、取り込み漏れの突き合わせ、毎朝のまとめのメール、時間主導型トリガー。直したミス：既読のメールの取り込み漏れ・タイムゾーン・全角の数字の数量 | コードはローカルで Gmail・スプレッドシートの代わりを相手に実際に動かした結果。Apps Script・スプレッドシート・Gmail の画面は再現 |
| データ基盤：FileMaker から BigQuery へ | MIHON FM SYNC DEMO（`data-filemaker-sync`） | FileMaker の Data API のクライアント（ログイン・ページ送り・ログアウト）と取り込み：取引先・見積と、見積の画面のポータル「明細」を外部キーを持つ子テーブルに。取り込み後の件数・外部キー・金額の確認。直したミス：ポータルの行は 50 行まで・日付の形式・トークンの期限 | 相手は Claris の公開ガイドどおりに作った開発用の代わり（FileMaker Server は使っていません）。BigQuery Studio は再現 |
| データ基盤：SQL の変換処理の管理 | MIHON DATAFORM DEMO（`data-dataform`） | Dataform の SQLX：ソースの宣言 → 1 注文 1 行のビュー → 増分のテーブル → 日別の KPI。件数・重複・必須の列のアサーション、GitHub Actions の CI（コンパイルと、空の raw に対して全部を作るテスト）。直したミス：注文の重複で止まらない KPI・増分のテーブルの重複・コンパイルだけの CI | Dataform CLI の出力と SQL の結果は本物（ローカルの検証環境）。GitHub Actions と BigQuery Studio の画面は再現（CI のログは同じコマンドをローカルで実行した出力） |
| データ基盤：データ品質と費用の監視 | MIHON DQ WATCH DEMO（`data-quality-watch`） | テーブルごとの到着・件数（ふだんと比べて）・重複・NULL のチェックと結果のテーブル、`INFORMATION_SCHEMA.JOBS` から利用者・ダッシュボードごとのクエリの費用、しきい値を超えたときの通知、過去の日付で誤報を数えるバックテスト。直したミス：週末の誤報・UTC の CURRENT_DATE()・親のスクリプトの行の二重計上 | チェック・費用・通知の出力は本物（通知はローカルの受け口へ。Slack には送っていません）。BigQuery Studio は再現 |
| データ基盤：取引先ファイルの取り込み | MIHON SUPPLIER INGEST DEMO（`data-gcs-ingest`） | Cloud Storage への到着 → Eventarc → Cloud Run 関数（functions-framework）のイベント駆動の取り込み：スキーマ（列・型・形式）と照らして不正な行を隔離用のテーブルへ、原因を直したあとの再処理。直したミス：1 行の誤りでファイル全体が入らない・Shift_JIS のファイル・同じイベントが 2 回届くと 2 回入る | 関数・取り込み・再処理の出力は本物（Cloud Storage と Eventarc はローカルの代わりで、CloudEvent を同じ形で送る）。BigQuery Studio は再現 |

- **本物**：コード・SQL・テスト・ターミナルの出力は、すべて作業フォルダー（`../movie-work/<id>/`）で実際に動かした結果です（`tools/snapshots/<id>/` で記録して再生）。Python は `../movie-work/toolchains/` の Python 3.12（uv）です。
- **Google Cloud について**：この PC には Google Cloud のアカウントがないため、BigQuery の SQL は自作の `tools/bq_local.py`（BigQuery の方言を sqlglot で DuckDB に変換。分割・クラスタ・パーティション フィルタ必須・dry run の読み取り量・`INFORMATION_SCHEMA.JOBS` も BigQuery と同じ規則で扱う）で実行しています。Cloud Run・Scheduler・Eventarc・Secret Manager などの本番の構成は、各プロジェクトの README と設定ファイルに書いた設計で、動画の中ではデプロイしていません。
- **再現**：Google Cloud のコンソール・Apps Script・スプレッドシート・Gmail・GitHub Actions・Claude Code の画面（ログインが必要なため。ロゴとタブのファビコンは本物）。コンソールに出るテーブル・スキーマ・クエリの結果は、ローカルで実際に作ったものです。
- **データ**：会社・店・人・データはすべて架空・合成です（作り方は各 docs に記載）。「みほん生活館」という名前は Web で検索して、同じ名前の実在の会社・店がないことを確かめました。
- **日付**：画面上の日付は 2026/11/02〜11/15 で、同じ日のほかの動画と時間帯が重ならないように確認しています（途中のカットを含めた開始から終了まで）。どこまでが本物かは各動画の `docs/videos/<id>.md` にあります。

### kintone の動画（自主開発・4 本・2026-12-13 追加）

架空の生活雑貨チェーン「みほん生活館」の業務アプリ（kintone）を作る自主開発のプロジェクトです（JavaScript カスタマイズ・プラグイン・REST API の同期・見積書の PDF）。どれも TypeScript / JavaScript で書き、7 分前後で **核心の部分を実際に開発して動かし、テストと画面の確認で見つけた 3 つのミスを直すところ** を収録しています。一覧ページでは分野「システム開発」→ スタック「kintone」で絞り込めます（「動画の分類と絞り込み」）。

| 区分：業務 | 動画（id） | 開発して動かしたもの | 本物と再現 |
| --- | --- | --- | --- |
| kintone：案件管理のカスタマイズ | 案件管理（`kintone-customize`） | dts-gen でフィールドから型、見積明細（テーブル）の金額・小計・税率ごとの消費税・合計の計算（`calc.ts` と vitest）、取引先コードから取引先マスタの値を入れる、過去の受注予定日では保存しない、esbuild と cli-kintone の `customize apply`。直したミス：明細ごとの端数処理（インボイスでは税率ごとに 1 回）・変更のイベントで async（Promise に対応していない）・`new Date('YYYY-MM-DD')` は UTC | コード・テスト・ターミナルの出力・画面の中身は本物（kintone-local で実際に動かしたもの）。kintone の画面の見た目は再現 |
| kintone：基幹システムとの同期 | 取引先の同期（`kintone-api-sync`） | 基幹の CSV（毎晩 12,000 件超）を取引先マスタのアプリへ：`@kintone/rest-api-client` で全件を読み、変わった取引先の変わった項目だけを追加・更新、金額の正規化と読めない値の報告。直したミス：offset は 1 万まで（ID の順に読む）・2,000 件ずつの一括更新が途中で止まる・営業が kintone で変えた担当営業を基幹の古い値で上書き | 同上。基幹の CSV は seed が作った架空のデータ |
| kintone：修繕依頼のプラグイン | 営業日で期限を入れる（`kintone-plugin`） | cli-kintone のテンプレートから作るプラグイン：受付日と緊急度から、土日・祝日（内閣府の CSV）・会社の休業日を除いた営業日で対応期限、プラグインの設定画面（設定の値は文字列）、署名・パッケージ・アップロード、node:test・ESLint。直したミス：`toISOString` は UTC の日付・CSV の日付は月日をゼロで埋めていない・年末年始は祝日ではない | 同上。祝日の CSV は内閣府のホームページのそのままのファイル |
| kintone：見積書の PDF | 見積書を作る（`kintone-pdf-quote`） | レコードの詳細画面のボタンで、ブラウザーの中で pdf-lib の見積書を作り（Noto Sans JP を jsDelivr から SRI つきで読み、使った文字だけ埋め込む）、REST API でアップロードして添付ファイルに入れ、新しいタブで開く。直したミス：@pdf-lib/fontkit のサブセットの短い `loca` で文字が消える（グリフを全部読むテスト・長い形式）・添付ファイルは丸ごと置き換わる（残すファイルはダウンロードしてアップロードし直す）・明細 32 行の表がはみ出す（改ページ） | 同上。PDF のタブは、そのときの Chrome の PDF ビューアーの画面 |

- **kintone について**：本物の kintone（cybozu.com）はクラウドのサービスで、契約とログインが必要なため使っていません。代わりに、cybozu developer network の公開の仕様から作ったローカル専用の **kintone-local**（`tools/kintone-local/`。REST API・画面の JavaScript API・カスタマイズの適用・プラグイン）で動かし、公式のツール（cli-kintone・`@kintone/rest-api-client`・dts-gen）は本物をそこへ向けて実行しています。仕様に合わせたところと違うところは `tools/kintone-local/README.md` にあります。
- **本物**：コード・テスト・ターミナルの出力は、すべて作業フォルダー（`../movie-work/<id>/`）で実際に動かした結果です（`tools/snapshots/<id>/` で記録して再生）。kintone の画面の中身（計算した金額・エラー・添付ファイルなど）は、そのとき適用したコードを kintone-local の画面で実際に動かしたものです。
- **再現**：kintone の画面の見た目（kintone ヘルプの画面写真をもとに CSS を自作。ロゴとタブのファビコンは本物）。kintone-local のエラーの文面は、ドキュメントに載っているもの以外は再現です。画面のアドレスは `localhost:4796` のまま表示しています。
- **データ**：会社・取引先・案件・店舗・依頼はすべて架空です（作り方は各 docs に記載）。
- **日付**：画面上の日付は 2026/11/09〜11/14 で、同じ日のほかの動画と時間帯が重ならないように確認しています（途中のカットを含めた開始から終了まで）。どこまでが本物かは各動画の `docs/videos/<id>.md` にあります。

### 掲載中のサイト（一般・デモ）

| タブ | サイト | URL |
| --- | --- | --- |
| 一般 | さくらレンタカー（レンタカー管理システム（社内向け業務システム）） | https://car-rent.sakuragroup.jp/ |
| 一般 | THE SANCTUARY（完全会員制のオンラインヒーリングサロン） | https://the-sanctuary.jp/ |
| 一般 | THE SANCTUARY 画面一覧（the-sanctuary.jp の全画面を収録した一覧） | https://the-sanctuary-screens.vercel.app/ |
| デモ | LUMINA（会員制オンラインヒーリングサロン） | https://online-healing-salon.vercel.app/ |
| デモ | FixView Browser（Android 自動化向けブラウザ（Web デモ）） | https://android-automation-browser.vercel.app/ |
| デモ | PitchLab（投手のためのオンライン指導アプリ） | https://pitch-lab-app.vercel.app/ |
| デモ | ポイガチャ（ポイ活 × オリパ風 Web ガチャ） | https://gacha-point-platform.vercel.app/ |
| デモ | 今日も元気だねット（LINE 安否確認サービス） | https://genki-connect.vercel.app/ |
| デモ | Floor Plan Similarity Study（間取り図の類似性評価アンケート） | https://floorplan-similarity-survey.vercel.app/ |
| デモ | JEWEL NEBULA（ビデオスロット風 Web ゲーム（プロトタイプ）） | https://slot-game-demo-kappa.vercel.app/ |
| デモ | 応募者対応・面談設定 自動化システム（人材紹介事業向け（デモ版）） | https://recruit-reply-demo.vercel.app/ |
| デモ | 〇〇印房 オンラインストア（印鑑専門店のリニューアル案（操作できるプロトタイプ）） | https://hanko-prototype.vercel.app/ |
| デモ | 外貨インボイス照合システム（輸出入の HKD 照合を自動化（デモ版）） | https://fx-invoice-demo.vercel.app/ |
| デモ | 梅岩（ばいがん）（営業文章 AI 作成ツールの LP） | https://baigan-lp.vercel.app/ |
| デモ | 統合生産管理システム（製造業向けの基幹業務システム（デモ）） | https://towa-imms.vercel.app/ |
| デモ | KintAI（AI 勤怠管理システム（ご提案用デモ）） | https://kintaiai.vercel.app/ |

- 下の 7 件は 2026-12-14 に追加しました。説明は各サイトに書かれている機能から書き、サイトの中に出てくる会社名や、使っている技術は書いていません。
- **スタックは出しません**（2026-12-14）：サイト・デモ・ゲームでは、使っている技術（スタック）をカード・検索結果・検索の対象・ページのデータのどこにも出しません（`content/sites.ts` の `stack` は社内用のメモ。`lib/feed.ts` の `siteCard()` で外します）。スタックを出すのは動画だけです。検索では、サイトのアドレスのうちホスティングのドメイン（`vercel.app` など）も対象から外しています。
- JEWEL NEBULA と統合生産管理システムのファビコンは Next.js の既定のものなので、サイトの中のロゴを撮ってアイコンにしています（`logoFrom`）。〇〇印房は開くと案内の小窓が出るので、閉じてから撮影しています（`dismiss`）。


### 掲載中のゲーム（ゲーム・20 本）

日本で親しまれている遊びをもとにしたオリジナルのゲームです（作り方は [docs/games/README.md](docs/games/README.md)）。将棋・花札・麻雀・大富豪・百人一首・リバーシは伝統的なルールのまま、名前・キャラクター・絵・音楽・ステージはすべて新しく作りました。BGM・効果音は WebAudio で合成しています（音のファイルはありません）。

ゲームの中の画像（キービジュアル・背景・人物・札の絵柄など、計 241 枚）のうち、クレーン横丁（12 枚）・縁側将棋（7 枚）・喫茶しろくろ（6 枚）・花暦こいこい（53 枚）・番狂わせ大富豪（14 枚）・みやび札（7 枚）・ことば花火（5 枚）・筆まる漢字帖（5 枚）・ナンプレ帖（4 枚）・ロジック絵巻（4 枚）・まちがい日和（4 枚）は差し替え済みで、残りの 120 枚はいまは **画像サンプル** です（一覧は [docs/games/prompts/README.md](docs/games/prompts/README.md)）。画像ごとに向いている AI ツール（Midjourney・niji・ChatGPT・Gemini・Stable Diffusion・FLUX・Firefly・Ideogram・Recraft・Leonardo）を選び、そのツール用のプロンプトと、どのツールでも使える英文のプロンプトを [docs/games/prompts/](docs/games/prompts/README.md) に用意しています。生成した画像を `public/games/<id>/img/<name>.png` に保存して `npm run game-images -- <id>` を実行すると差し替わり、`npm run capture -- <id>` でカードのプレビューも撮り直せます。駒・牌・トランプ・弾など、遊ぶのに欠かせない絵はコードで描いているので、画像サンプルのままでも遊べます。

| ゲーム | URL | 画像 | 資料 |
| --- | --- | --- | --- |
| 縁側将棋（本将棋 vs CPU（4 段階の強さ・駒落ち対応）） | `/games/shogi/index.html` | 7 枚 | [説明](docs/games/shogi.md)・[プロンプト](docs/games/prompts/shogi.md) |
| 喫茶しろくろ（リバーシ（CPU 4 段階・ふたりで対局）） | `/games/reversi/index.html` | 6 枚 | [説明](docs/games/reversi.md)・[プロンプト](docs/games/prompts/reversi.md) |
| 花暦こいこい（花札こいこい vs CPU） | `/games/hanafuda-koikoi/index.html` | 53 枚 | [説明](docs/games/hanafuda-koikoi.md)・[プロンプト](docs/games/prompts/hanafuda-koikoi.md) |
| 番狂わせ大富豪（大富豪（大貧民）vs 3 CPU） | `/games/daifugo/index.html` | 14 枚 | [説明](docs/games/daifugo.md)・[プロンプト](docs/games/prompts/daifugo.md) |
| みやび札（百人一首かるた ― CPU 対戦・ちらし取り・決まり字練習） | `/games/hyakunin-isshu/index.html` | 7 枚 | [説明](docs/games/hyakunin-isshu.md)・[プロンプト](docs/games/prompts/hyakunin-isshu.md) |
| ことば花火（打って打ち上げるローマ字タイピング） | `/games/hanabi-typing/index.html` | 5 枚 | [説明](docs/games/hanabi-typing.md)・[プロンプト](docs/games/prompts/hanabi-typing.md) |
| 筆まる漢字帖（熟語クロス・四字熟語・難読漢字の漢字パズル） | `/games/jukugo-puzzle/index.html` | 5 枚 | [説明](docs/games/jukugo-puzzle.md)・[プロンプト](docs/games/prompts/jukugo-puzzle.md) |
| ナンプレ帖（9×9 の数字パズル ― 4 段階の難易度と今日の一問） | `/games/nanpure/index.html` | 4 枚 | [説明](docs/games/nanpure.md)・[プロンプト](docs/games/prompts/nanpure.md) |
| ロジック絵巻（和のお絵かきロジック ― 5×5 から 20×20 まで 31 問） | `/games/oekaki-logic/index.html` | 4 枚 | [説明](docs/games/oekaki-logic.md)・[プロンプト](docs/games/prompts/oekaki-logic.md) |
| まちがい日和（和の風景の間違い探し ― 6 つの景色） | `/games/machigai-sagashi/index.html` | 4 枚 | [説明](docs/games/machigai-sagashi.md)・[プロンプト](docs/games/prompts/machigai-sagashi.md) |
| 花明かりの写真館（坂の町の写真館をめぐる、春のノベルゲーム） | `/games/sakura-novel/index.html` | 27 枚 | [説明](docs/games/sakura-novel.md)・[プロンプト](docs/games/prompts/sakura-novel.md) |
| こしば日和（柴犬の子犬を育てる、リアルタイム育成ゲーム） | `/games/shiba-ikusei/index.html` | 14 枚 | [説明](docs/games/shiba-ikusei.md)・[プロンプト](docs/games/prompts/shiba-ikusei.md) |
| 宵月麻雀（4人打ちリーチ麻雀 vs CPU） | `/games/mahjong/index.html` | 8 枚 | [説明](docs/games/mahjong.md)・[プロンプト](docs/games/prompts/mahjong.md) |
| 千代紙飛行（折り鶴の縦スクロールシューティング） | `/games/orizuru-shooting/index.html` | 7 枚 | [説明](docs/games/orizuru-shooting.md)・[プロンプト](docs/games/prompts/orizuru-shooting.md) |
| 宵宮ビート（祭り囃子の 4 レーン音楽ゲーム） | `/games/matsuri-rhythm/index.html` | 5 枚 | [説明](docs/games/matsuri-rhythm.md)・[プロンプト](docs/games/prompts/matsuri-rhythm.md) |
| 夜空のアーチ（夏のナイターのホームラン競争） | `/games/homerun-derby/index.html` | 8 枚 | [説明](docs/games/homerun-derby.md)・[プロンプト](docs/games/prompts/homerun-derby.md) |
| 和菓子ころりん（重箱の和菓子あわせパズル） | `/games/wagashi-merge/index.html` | 14 枚 | [説明](docs/games/wagashi-merge.md)・[プロンプト](docs/games/prompts/wagashi-merge.md) |
| 宵祭り金魚すくい（夏の夜店の金魚すくい） | `/games/kingyo-sukui/index.html` | 12 枚 | [説明](docs/games/kingyo-sukui.md)・[プロンプト](docs/games/prompts/kingyo-sukui.md) |
| クレーン横丁（2 ボタンのクレーンゲーム） | `/games/crane-game/index.html` | 12 枚 | [説明](docs/games/crane-game.md)・[プロンプト](docs/games/prompts/crane-game.md) |
| 宵灯りのほこら（妖の里をめぐる、30 分の和風 RPG） | `/games/hokora-rpg/index.html` | 25 枚 | [説明](docs/games/hokora-rpg.md)・[プロンプト](docs/games/prompts/hokora-rpg.md) |

## 画面の環境（全動画共通）

- **Windows 11**（ライトモード）。タスクバーは中央揃え、右側に IME（あ / A）・Wi-Fi・音量・時計（日付 2 段表示）・通知ベル。時計は動画の経過時間に合わせて進みます
- Chrome は現行の見た目。タブのファビコンは各サービスの本物（下表）
- マウスポインターは Windows 標準のポインター画像。Microsoft IME の変換候補ウィンドウと、クリップボード履歴（Win + V）は Windows 11 の見た目

### 本物のアイコン・ファビコン・ロゴ（`public/shared/`）

`npm run favicons`（`tools/favicons.js`）で各サービスの公開ページが指定しているファイルを取り直せます（2026-11-17 取得）。

| ファイル | 使う場所 | 出どころ |
| --- | --- | --- |
| `favicons/default.png` | ファビコンのないページ（開発サーバー・自作のモニター画面・PDF ビューア・view-source） | Chrome 本体のアイコン（Chromium のソース `ui/resources/…/default_favicon.png`、BSD ライセンス） |
| `favicons/shopify.png` | Shopify の管理画面・テーマエディタ・テーマストア | `cdn.shopify.com/static/shopify-favicon.png`（themes.shopify.com が指定） |
| `favicons/makeshop.ico` | makeshop の管理画面（console.makeshop.jp） | `console.makeshop.jp/favicon.ico` |
| `favicons/studio.svg` | STUDIO のエディタ | `app.studio.design/favicon.svg` |
| `favicons/github.svg` | GitHub | `github.githubassets.com/favicons/favicon.svg` |
| `favicons/gmail.ico` | Gmail | Gmail の受信トレイのファビコン |
| `favicons/ga.svg` `gtm.svg` `ta.svg` | Analytics / Tag Manager / Tag Assistant | 各サービスのファビコン（gstatic.com・tagassistant.google.com） |
| `favicons/schema.ico` | Schema Markup Validator | `schema.org/docs/favicon.ico` |
| `favicons/sveltia.svg` | Sveltia CMS（Né の /admin） | Sveltia CMS がロゴ未設定のときにファビコンにする自身のロゴ（公開バンドルから取得、MIT） |
| `favicons/wordpress.png` | サイトアイコンのない WordPress の管理画面・ログイン画面 | WordPress 本体の `wp-includes/images/w-logo-blue-white-bg.png`（GPL） |
| `favicons/notahotel.ico` `tabisuruwagashi.png` | 各サイト | 各サイトのファビコン。Shopify のストアのファビコンは各動画のスナップショットに含まれます |
| `logos/shopify.svg` | Shopify 管理画面の左上 | shopify.com のヘッダーのロゴ |
| `logos/makeshop.svg` | makeshop の管理画面 | console.makeshop.jp のログイン画面のロゴ |
| `logos/studio.svg` | STUDIO のエディタの左上 | app.studio.design のログイン画面のロゴ |
| `icons/chrome.webp` `vscode.webp` `edge.webp` | タスクバー | この PC にインストールされている Chrome / VS Code / Edge の実行ファイルから取り出したアイコン |
| `icons/start.webp` `explorer.webp` `store.webp` ほか | タスクバー | Windows 11 のシステムアイコン |
| `icons/fl-*.svg` | タスクバーの右側 | Microsoft の Fluent UI System Icons（MIT） |
| `icons/figma.svg` | タスクバー | Figma のロゴ |
| `cursors/*.webp` | マウスポインター | この PC の `C:\Windows\Cursors\aero_*.cur` |
| `fonts/codicon.ttf` `fonts/seti.woff` | VS Code のアイコン・ファイルアイコン | VS Code 自身のアイコンフォント（`@vscode/codicons`、CC BY 4.0）と Seti のアイコンフォント（VS Code のリポジトリ、MIT） |

### ぼかし（編集でかけたもの）

| 動画 | ぼかした箇所 |
| --- | --- |
| STUDIO | アドレスバーのプロジェクト ID |
| Né | Tag Manager のアカウント ID・コンテナ ID、Analytics のプロパティ ID（アドレスバー）、`git push` の出力のリポジトリ所有者名 |
| makeshop（旅わが・日清） | ショップ ID（＝管理画面のログイン ID） |
| NOT A HOTEL | `git push` の出力のリポジトリ所有者名（本番サーバーは SSH の接続名 `notahotel-prod` で表示し、アドレスは出していません） |
| Shopify の動画 | 顧客・会員・担当者の氏名・メールアドレス・住所など（日清・Soup Stock Tokyo・KANADEMONO・Kanro）、`.env` のシークレット（Soup Stock Tokyo・Kanro。SANYO は伏せ字）。いずれも再現用の値ですが、本物の個人情報・鍵に見えないようにしています |
| WordPress の動画 | テスト会員・テスト注文・テスト予約のお客様の氏名・メールアドレス・住所、口座番号、reCAPTCHA・Stripe のキー、サーバーの接続情報・DB のパスワード・AWS の ID など（いずれも再現用の値。管理画面の中は `wp-frame.js` が同じぼかしをかけます） |

ぼかしたい箇所を増やすときは、要素に `class="pii"` を付けます（`public/shared/win11.css`）。

### 日付について（確認していただきたい点）

動画はすべて 2026 年 11 月 1〜15 日の収録です（画面の時計の日付）。本番サイトは 2026/11/17〜18 に取り込んだため、画面上の日付より後の内容が含まれる場合があります（サイトは本番と同一の構成のまま変えていません）。

- Né：サイトに「GOOD DESIGN AWARD 2026」のロゴがあります（グッドデザイン賞の発表は例年 10 月で、画面の日付 11/1 と矛盾しません）
- 旅わが：プレビュー / 公開ショップのお知らせ・記事・レビューに 2026/06〜11 の日付があります
- STUDIO：お知らせの最新は 2026.2.21 で、11/1 の日付と矛盾しません
- NOT A HOTEL：お知らせの最新（NOTA への社名変更）が 2026/10/05 のため、画面の日付 2026/11/01 と矛盾しません
- Shopify の 6 本（画面の日付 2026/11/02〜11/12）：ストアの画面は 2026/11/17 に取り込んだため、冬のキャンペーン・期間限定商品・賞味期限の表示など、画面の日付より後の内容が含まれます
- WordPress の 12 本（画面の日付 2026/11/02〜11/13）：サイトと管理画面は 2026/11/17〜18 に取り込みました。管理画面の「今日」の日付・時刻は取り込み時に画面の日付と時計に置き換えています（`tools/wp/playground.js`）。画面の日付より後のお知らせ・イベントは、目立つものを各動画で外すか日付を合わせています（各動画の docs）

## ツール（`tools/`。Node.js 22.18 以上と Google Chrome が必要）

| コマンド | 内容 |
| --- | --- |
| `npm run timeline`（`-- <id>` で 1 本だけ） | 全編を高速再生して長さ・チャプター時刻を測り（`generated/timeline.json`）、サムネイル（`public/thumbs/videos/<id>.webp`、`thumbAt` 秒の場面）を撮影します |
| `npm run verify`（`-- <id>` で 1 本だけ） | 全編を高速再生して、スクリプトのエラー・読み込めないファイル（画像のパスの誤りなど）・入力した文字の食い違いを報告します。`--shots=12,95 --out=<フォルダ>` でその秒のスクリーンショットも撮ります |
| `npm run check`（`-- <id>`） | 入力中の文字が画面に見えていない瞬間（字幕・キー表示の下、枠の外）がないかを確認します |
| `npm run pointer`（`-- <id>`） | ポインターと問題箇所の枠を確認します：クリック・ポイントした位置が目標の要素の上か、画面の外・字幕の下でないか、表示されていない要素（閉じたメニュー・隠れたタブ・幅 0 の複製）へ向かっていないか、枠が出ているのに目標が画面にない瞬間がないか（`--scrolls` で、目標を見せるために自動でスクロールした箇所も一覧） |
| `npm run snapshot -- <id>` | 動画の中に映る本番サイトを取り込み直し、画像を WebP に変換します（Shopify のストアは `tools/snapshot-store.js`、ほかは `tools/snapshots/<id>/update-snapshot.js`） |
| `npm run capture`（`-- <id>`） | 一般・デモ・ゲームのサイトのプレビュー画像（PC・ページ全体・スマホ、WebP）とファビコンを撮影します（ゲームは `public/` をその場で配信して撮影）。`logoFrom` があればサイトのロゴを撮ってアイコン（`<id>-logo.*`）に、`dismiss` があれば先にそのボタンを押して小窓を閉じます |
| `npm run game-images`（`-- <id>`） | ゲームの画像：`images.json` の画像サンプルを描き、`img/` に保存した生成画像（PNG / JPEG / WebP）を指定のサイズの WebP にして差し替え（透過が必要な画像は単色の背景を切り抜き）、プロンプトのシート（`docs/games/prompts/`）を書き出します。`--samples` でサンプルを描き直し |
| `npm run game-check`（`-- <id>`） | ゲームを PC（1440×900）とスマホ（390×844）の大きさで開き、エラー・読み込めないファイル・ページのスクロール・画像のサイズ・ゲームの自己テスト（`window.__gameSelfTest`）を確認します（`--out=<フォルダ>` でスクリーンショット） |
| `npm run webp`（`-- <id>`） | 画像を WebP に変換して参照を書き換えます（`--dry` で確認だけ） |
| `npm run favicons` | 各サービスの本物のファビコン・ロゴを取り直します |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript の確認 |

### ポインターと問題箇所の枠（`public/shared/engine.js`）

- 位置はすべて動画のページ自身の画面（1920 × 1080）の座標です（`Demo.screenRect`）。動画のページは再生ページの中では同じオリジンの iframe なので、iframe をさかのぼるのは動画のページまで（それより上へ行くと、再生ページの縮小・中央寄せの座標になり、ポインターと枠がずれます）
- `clickUi` / `hoverUi` / `moveToEl` は、目標が見えていなければ先にスクロールします（ページ・スクロールする枠・WordPress の管理バーの下・タスクバーの下。コードエディターの行は `Kit.Code` が自分でスクロール：`Demo.revealers`）
- 問題箇所の枠（`Issue.show` / `Issue.ok`）は、目標の見えている部分を囲みます。目標が画面にない間（別のタブ・スクロールで外れた）は描きません
- 台本を書くときの注意：
  - 同じ要素の非表示の複製がよくある（スマホ用の価格・注文ステータスなど）：見えている方を選ぶ
  - セレクターを並べた `querySelector('a, b')` はページ内の順で最初の要素を返す
  - WordPress の閉じたサブメニューは `top: -1000em`：ホバーのあと `opensub` を付ける
  - ブロックエディターでは管理メニューが隠れている：戻るボタンかアドレスバーで移動する
  - ダイアログは閉じてから、その後ろをクリックする

### Shopify の動画を増やすとき

1. 既存の Shopify の動画（例：`public/videos/nissin-store/`）を参考に `public/videos/<id>/` を作る（`index.html` は共通のまま、`js/config.js` に工程・ストア・取り込むページを書く）
2. `npm run snapshot -- <id>`（`config.js` の `snapshot` を読んでストアを取り込み、WebP に変換）
3. `js/scenario.js` に台本を書く（管理画面は `Kit.Admin` と `Kit.H`、コードは `Kit.Code` / `Kit.Term`、ストアは `Kit.Store`、日本語入力は `Kit.codeScript` / `Kit.typeInput`）
4. `content/videos.ts` にエントリーを足して `npm run timeline -- <id>`、`npm run verify -- <id>`、`npm run check -- <id>`、`npm run pointer -- <id>`

### WordPress の動画を増やすとき

1. 既存の WordPress の動画（例：`public/videos/wp-crooz/`）を参考に `public/videos/<id>/` を作る（WordPress の画面はブラウザのページ `wp` に表示）
2. `tools/snapshots/<id>/capture-wp.js` を書いて実行：`tools/wp/playground.js` で本物の WordPress（日本語）を起動し、サイトの公開データ・wordpress.org のプラグイン（`cap.translations()` で日本語化）を入れ、動画の操作を実際に行って画面を取り込む → `js/wp-snapshot.js` と `assets/wp/`。続けて `node tools/webp.js <id>`
3. 公開中のサイトは `npm run snapshot -- <id>`（`config.js` の `snapshot`）
4. `js/scenario.js` に台本を書く（WordPress の画面は `WP.show(key)`、入力は `Demo.typeInto(WP.typeInto(name), …)`、PHP は `Kit.Code` がハイライト。WordPress のコーディング規約どおりタブでインデント）
5. `content/videos.ts` にエントリーを足して `npm run timeline -- <id>`、`npm run verify -- <id>`、`npm run check -- <id>`、`npm run pointer -- <id>`

### EC-CUBE の動画を増やすとき

EC-CUBE の管理画面・ショップの画面は、この PC の上で動かした **本物の EC-CUBE** から取り込みます（`tools/eccube/`）。PHP は WebAssembly 版（@php-wasm/node）、データベースは SQLite なので、PHP やデータベースのサーバーはインストールしません。

- 準備（一度だけ。プロジェクトの外の `../eccube-local/`）：`runner/` で `npm install @php-wasm/node@3.1.65 @php-wasm/universal@3.1.65`。`inst/base/` に EC-CUBE 4.3.1-p1（公式の zip、SHA-256 を照合）をインストール済み（`node tools/eccube/runtime.js install4 <フォルダ>`）。`src2w/ec-cube2/` に EC-CUBE 2（GitHub の eccube2-weekly-20261110。SQLite に対応した最初の版）
- 動画ごとの EC-CUBE：`node tools/eccube/runtime.js instance <id> [4|2]` で `../eccube-local/inst/<id>/` にコピーを作り、`node tools/eccube/runtime.js serve <フォルダ> [ポート]` で起動（管理画面は `/admin`。ログインはそのコピー専用の admin / password で、実在のショップのアカウントには一切ログインしません）
- 取り込み：`tools/snapshots/<id>/capture-ec.js` から `tools/eccube/capture.js` を使い（使い方はファイルの先頭）、動画で行う操作を本物の EC-CUBE で実際に行って画面を取り込む → `js/ec-snapshot.js`（`window.EC_SNAPSHOT`）と `assets/ec/`。動画の中では WordPress の動画と同じ `public/shared/wordpress/wp-frame.js` が `window.EC` として表示します（`EC.show(key)` …）。続けて `node tools/webp.js <id>`
- EC-CUBE 3（データ移行の動画）：自分で用意したコピーを、`runtime.js` が PHP 7.4・`html/` を公開フォルダとして動かします（`capture.js` の `dir`・`merge`）
- コードエディター（`Kit.Code`）は Twig（拡張子 .twig）も色分けします
- そのほかは WordPress の動画と同じです（公開中のサイトは `npm run snapshot -- <id>`、確認は `verify` / `check` / `pointer` / `timeline`）

### 自主開発の動画を増やすとき（システム開発・モバイルアプリ・AI）

コード・出力・画面はすべて、実際に作って動かしたプロジェクトから取り込みます。

1. プロジェクトの外に作業フォルダー（`../movie-work/<id>/`）を作り、npm・pip などのインストールもそこだけで行う（このリポジトリの `package.json` には足さない）。各言語の開発ツールは `../movie-work/toolchains/` のもの（シェルごとに `source ../movie-work/toolchains/env.sh`）。PHP は php-wasm だけ
2. `tools/snapshots/<id>/` に取り込みのスクリプトを書く：コードの段階ごとにプロジェクトを実際に動かし、テスト・ターミナルの出力・サーバーのログを記録し、アプリの画面を DOM と CSS で取り込む → `public/videos/<id>/js/` の生成ファイル（例：`sys-inventory-order`・`sys-salon-booking`・`ai-rag-knowledge`）。AI のモデルは transformers.js をヘッドレス Chrome で動かす（WebAssembly）
3. `js/config.js` の `project.path` は `'C:\\dev\\<名前>'`（JavaScript の文字列なので `\` を 2 つ）、`start` は画面の日付と時刻
4. 台本（`js/scenario.js`）・`content/videos.ts` のエントリー（`client: '自主開発（○○向け）'`・`url: ''`・タグの先頭に「自主開発」）・`docs/videos/<id>.md`（本物と再現の区別）を書き、`timeline` / `verify` / `check` / `pointer`

- コードエディター（`Kit.Code`）は TypeScript（.ts・.tsx）と SQL（.sql）も色分けします（`public/shared/kit/kit.js`）
- 一覧ページの分類は、エントリーの `stack`（`lib/categories.ts` のキー）で決まります。新しいスタックは `STACKS` に 1 行足します（「動画の分類と絞り込み」）

#### モバイルアプリの動画（`public/shared/mobile/`・`tools/mobile/capture.js`）

アプリの画面は本物：React Native（Expo）のコードを作業フォルダーで esbuild-wasm により react-native-web 用にビルドし、ヘッドレス Chrome でスマホの大きさに開いて実際に操作した画面を DOM＋CSS で取り込みます（WordPress の画面と同じ形式）。Android SDK・Xcode・Metro は使いません。エミュレーターの枠と OS の部品は再現です。

| 部品 | 内容 |
| --- | --- |
| `tools/mobile/capture.js` | `start({ id, global, file, assets })` → `page({ width, height, now })` → `tap`・`scroll`・`capture(page, key, { inputs, url })` → `finish()` → `npm run webp -- <id>`。同じサーバーの Web 画面（受付・店舗ボード・管理画面）も別の `global` で取り込める。ひな形は `../movie-work/app-takeout-order/harness/` |
| `Mobile.Phone` | エミュレーターの窓（`android`：Pixel 風＋ツールバー／`ios`）。`mount`・`preload`・`show(key, { anim })`・`tap('文字' \| 'css:…')`・`drag(dy)`・`splash`・`devbar`・`dialog` / `tapDialog`・`notify`・`airplane(on)`（機内モードのアイコン）。時計は動画の時計 |
| `Mobile.Snap` | 取り込んだ画面をエミュレーターの中やブラウザーのページに表示（`show`・`el`・`byText`・`typeInto`・`scroll`） |
| `Mobile.TermTabs` / `Mobile.Expo` | VS Code の複数ターミナル（右の一覧）／ Expo CLI の出力（QR は qrcode-terminal の本物、`a` で Android、バンドルの進み具合） |
| 配置 | `pins` に `../mobile/android.svg:emu`、VS Code / Chrome は `Win.open(app, 'dock-left')` |

- 注意：react-native-web の `Alert.alert` は何も表示しないため、呼び出しを記録して `Phone.dialog` で同じ文面を描く。取り込みのブラウザーで 2 つのページを使うときは、クリックの前に `page.bringToFront()`（裏のタブでは puppeteer の `click()` が終わらない）

#### さまざまなスタックの動画（開発ツール・取り込み）

| 項目 | 内容 |
| --- | --- |
| 開発ツール | `../movie-work/toolchains/`（Python 3.12（uv）・JDK 21・Maven・Go・.NET SDK 10・Rust（GNU）・MSYS2 の Ruby と gcc・Flutter・Android SDK）。`env.sh` / `env.ps1` がそのシェルだけ PATH とキャッシュの場所を設定。Gradle は各プロジェクトの `gradlew` |
| PostgreSQL | PGlite を pglite-server で（`--max-connections`）。接続はプリペアドステートメントを使わない設定にする：psycopg は `prepare_threshold: None`、pgx は `default_query_exec_mode=simple_protocol`、pgjdbc は `preferQueryMode=simple`、Flyway は `transactional-lock=false`。データベース名は無視されるので、テストは別のポートで別の pglite-server |
| キャンバスの画面 | `public/shared/mobile/mobile.js` の画像の画面（`img`・タップの領域 `regions`・入力欄・長い画面・端の色。`?regions=1` で領域を表示）と `tools/mobile/capture-image.js`（Flutter の Web 版をセマンティクスでタップして撮影） |
| Shadow DOM | Ionic などは `tools/snapshots/app-insurance-visit/shadow-capture.cjs`（`getHTML({ shadowRoots })`）で取り込む |
| サーバーの停止 | Windows ではコンソールのないプロセスに Ctrl+C を送れないため、uvicorn は `should_exit`（例：`tools/snapshots/ai-nurse-roster/serve.py`）、dotnet は `ctrlc.ps1`（AttachConsole）で止める |
| この PC の注意 | システムの `msvcp140.dll` が古く（VS2015）、新しいネイティブの wheel は落ちることがある → その一つ前の版を使う（DLL はコピーしない）。`vcruntime140_1.dll` もないため、Jest 30 などは Vitest にする |
| コードの色分け | `kit.js` は TypeScript・SQL・PHP・Vue・Svelte・Dart・Python・Ruby / ERB・Go・Rust・Java・Kotlin・C# / Razor・XML なども色分け（`vscode.js` に各ファイルのアイコン） |

## 管理画面とアクセス解析（2026-11-20 追加）

ポートフォリオを見た人の記録を集計する管理画面です。`npm start`（または `npm run dev`）で動かしたサーバーで使えます。

| ページ | 中身 |
| --- | --- |
| `/admin` | ダッシュボード：訪問者・ページビュー・再生・総視聴時間・平均視聴率・直帰率・滞在時間（前の期間との比較と推移）、いまサイトにいる人、グラフ一式（下表）、最近の訪問者（IP 別）、アクセス履歴。30 秒ごとに自動で更新 |
| `/admin/visitors` | 訪問者の一覧（**IP アドレスごとに 1 人**）：ブラウザー・OS・デバイス・初回と最終のアクセス・訪問回数・ページビュー・見た動画・視聴時間。検索・並べ替え・CSV |
| `/admin/visitors/<id>` | 1 人の詳細：使ったブラウザーと OS の組み合わせ・User-Agent、**見た動画（最大到達位置・視聴時間・完走）**、アクセスした日・時間帯、訪問ごとに開いたページと操作（詳細を開いた・再生・25/50/75%・最後まで）。メモ・集計からの除外・記録の削除 |
| `/admin/videos`・`/admin/videos/<id>` | 動画ごと：詳細を開いた回数・再生・視聴者・平均視聴率・完了、視聴の維持率、チャプターごとの離脱、見た人 |
| `/admin/history` | アクセス履歴（ページを開くたびに 1 件・新しい順）。IP・ページの種類・動画で絞り込み、CSV |
| `/admin/settings` | **アバター（ロゴ・動画の透かし）と透かしの位置**、**パスワードの変更**、自分の IP の除外、ログイン中のブラウザー、CSV の書き出し、古い記録の削除 |

上部で期間（24 時間・7 日・30 日・90 日・1 年・全期間）を切り替えられます。ボット（検索エンジンのクローラー・ヘッドレス Chrome など）は「ボットを含める」をオンにしたときだけ数えます。時刻はすべて日本時間です。

**グラフ**（`components/admin/charts.tsx`。ライブラリーを使わず SVG で描画）：折れ線（面）・積み上げ棒・横棒ランキング・ドーナツ・円・帯（デバイスの割合）・ヒートマップ（曜日 × 時間帯）・カレンダー（26 週間）・ヒストグラム・ファネル・散布図（バブル）・ツリーマップ・レーダー・ゲージ・サンキー（流入元 → 最初のページ → 行動）・スパークライン。すべてマウスを重ねると数値が出て、カードの「表」で数値の表に切り替えられます。色は役割ごとに固定（Chrome はいつも同じ色など）で、色覚の多様性に配慮した配色を検証して使っています（明るい表示とダーク表示）。

**パスワード**：初期パスワードは `loveapple12345` です。ログイン後、`/admin/settings` で変更してください（初期のままの間は、ダッシュボードに注意が出ます）。データベースにはパスワードそのものではなく scrypt のハッシュだけを保存します。8 回続けて間違えると、その IP アドレスからは 15 分間ログインできません。ログインは 7 日間有効で、パスワードを変更するとほかのブラウザーはログアウトされます。ログイン画面（`app/(admin)/admin/login/route.ts`）は React を使わないサーバーの HTML です（以前の React のフォームは、パスワード欄を書き換えるブラウザーの拡張機能などがあると、表示から約 0.5 秒で消えることがあったため）。JavaScript がオフでもログインできます。**管理画面のクラス名は `tp-` で始めます（`ad-` は使わない）**：広告ブロッカー（EasyList など）は `.ad-main`・`.ad-side`・`.ad-card`・`.ad-btn`・`.ad-field` などのクラスを持つ要素を「広告」として非表示にします。以前の `ad-` のクラス名では、広告ブロッカーを入れたブラウザーでログインのフォームが約 0.5 秒で消え、ダッシュボードが真っ白になっていました（2026-11-20 に `tp-` へ変更。EasyList・EasyList Japan・AdGuard・uBlock・Fanboy の一般ルールに当たらないことを確認済み）。新しいクラス名を足すときも、`ad`・`ads`・`banner`・`sponsor`・`promo` などの語は避けてください。管理画面の表示に失敗したときは、白い画面のままにせず、原因（エラーの内容）とやり直しのボタンを表示し、同じ内容をサーバーの記録に送ります（`app/(admin)/admin/error.tsx`・`app/global-error.tsx`、React が描けずページが空のときは `app/(admin)/layout.tsx` の見張り役が表示。記録は `/admin/client-error` に届き、Vercel ではデプロイの「Logs」に `[admin:browser]` として出ます）。パスワードを忘れたときは、データベース（Turso ならその管理画面のシェル、ファイルなら `data/analytics.sqlite`）の `meta` 表から `admin_password` の行を消すと、初期パスワードに戻ります。

**記録する内容**：IP アドレス、ブラウザー・OS・デバイス（User-Agent と User-Agent Client Hints。Chrome・Edge では Windows 11 と 10 も区別）、言語・タイムゾーン・画面の大きさ、参照元、開いたページ、再生ページで概要（もっと見る）を開いた動画（2026-12-14 より前は一覧で詳細を開いた動画）・プレビューを開いたサイト、再生ページでの再生（視聴時間・最大到達位置・25/50/75%・最後まで）。ページの表示が始まった時点で 1 件目を送るので、すぐに離れた人も数えます。管理画面へのアクセスと、ブラウザーが「トラッキングしない」（Global Privacy Control）を送っている人は記録しません。

**データベース**：SQLite。保存先は、サーバーを起動したときに次の順で決まります（`lib/server/db.ts`。どれも追加のパッケージは不要で、表は最初のアクセスで自動で作られます）。
1. **Turso**（クラウドの SQLite）：環境変数 `TURSO_DATABASE_URL` と `TURSO_AUTH_TOKEN` があるとき。Turso の HTTP API に `fetch` で送ります。**Vercel で公開するときはこれを使います。**
2. **ファイル**：`data/analytics.sqlite`（環境変数 `ANALYTICS_DB_PATH` で変更可。Node.js に組み込みの `node:sqlite`）。`npm start` で動かすサーバー向け。
3. **一時ファイル**：2 のファイルを作れないとき（Turso を設定していない Vercel など）。サイトとログインは動きますが、サーバーが入れ替わると記録とパスワードの変更が消えます。管理画面の上部に注意が出ます。Vercel ではサーバー（インスタンス）ごとに別の一時ファイルになるため、記録もページによって食い違います。

ログインの Cookie は署名付き（作成時刻・期限・乱数と、その HMAC）で、どのサーバーでも検証できます（`lib/server/auth.ts`）。署名の鍵はパスワードから作り、環境変数 `ADMIN_SESSION_SECRET` があればそれも混ぜます。2・1 のデータベースではさらにログインの記録（`admin_sessions`）も確かめるので、ログアウト・「ほかのブラウザーをすべてログアウト」・パスワードの変更がすぐに効きます。以前は記録だけで確かめていたため、Turso のない Vercel ではログイン後に「/admin → ログイン画面 → /admin …」と行き来して `ERR_TOO_MANY_REDIRECTS` になっていました（2026-11-20 修正）。

**Vercel で記録を残す手順**
1. Vercel のプロジェクトの「Storage」（または Marketplace）から **Turso** を追加して、データベースを作ります（無料枠あり）。手動で作る場合は turso.tech でデータベースを作り、URL（`libsql://…turso.io`）とトークンを控えます。
2. プロジェクトの「Settings → Environment Variables」に `TURSO_DATABASE_URL` と `TURSO_AUTH_TOKEN` があることを確かめます（Marketplace から追加した場合は自動で入ります。名前に接頭辞が付いた場合は、この 2 つの名前でも登録します）。
3. 再デプロイします。`/admin/settings` の「データベース」が「Turso」になっていれば完了です。続けてパスワードを変更してください。

**公開するときの注意**
- Vercel のようなサーバーレス環境ではファイルが残らないため、Turso を設定してください（上の手順）。設定しないと記録は一時ファイルにしか残りません（2026-11-20：以前はここでデータベースのファイルを作れず、ログインでサーバーエラーになっていました）。
- **このリポジトリは公開されているため、初期パスワードは誰でも読めます。** 公開したら、すぐに `/admin/settings` でパスワードを変更してください（Turso を設定した後に。一時ファイルのままだと変更が消えて初期パスワードに戻ります）。
- IP アドレスは、手前にプロキシ（nginx・Cloudflare など）がある場合、その転送ヘッダー（X-Forwarded-For）から読みます。プロキシの設定でこのヘッダーを正しく渡してください。
- IP アドレスは個人情報にあたる場合があります。公開サイトでは、プライバシーポリシーでアクセス解析をしていることを示すのがおすすめです。
- 動作確認のときに `TRACK_DEBUG=1` を付けてサーバーを起動すると、受け取った記録をサーバーのログに出します。


## 見た目の監査（2026-11-20）

再現した画面（ログインが必要なもの・アプリの枠）を、本物の画面写真・公式ヘルプ・公開されている CSS / JS と 1 画面ずつ比べて直しました。画面の日付（2026/11/01〜15）の時点の見た目に合わせています。

| 画面 | 主な修正 |
| --- | --- |
| Chrome の枠（全 37 本） | 2023 年のデザイン変更以降の見た目に（この PC の Chrome 157 を撮影して採寸）：タブ列 40px・#d3e3fd、左端のタブ検索、選択中のタブの裾の丸み、ツールバー 46px、アドレスバー 34px・#edf2fa（`shared/win11.css` の末尾） |
| タスクバー | 「タスク ビュー」のボタンを外した |
| VS Code | ステータスバーを日本語版の「行 N、列 N」に、エクスプローラーのフォルダー名を 1 行（はみ出しは …）に |
| デバイスモード（14 本） | DevTools を下に開いた状態で表示（デバイスモードは DevTools の機能のため）。倍率は残りの高さに合わせて表示。機種名は 390×844 に合う「iPhone 12 Pro」 |
| Shopify の管理画面・テーマエディタ | Polaris の本物のアイコン（@shopify/polaris-icons）、ナビの日本語ラベル（注文書・在庫転送・チェックアウト離脱・グロース ほか）、上部バー・ボタン・バッジ・モーダルを Polaris の値に。新しい管理画面（2026-09-15 から順次展開）は全ストアへの完了日が未公表のため、従来デザインの最終形にしています |
| makeshop の管理画面 | 2026-07-27 リリースの左メニュー・ヘッダー・右サイドバー、ページ名・URL・パンくず・トーストを管理画面の公開ファイルの定義どおりに |
| STUDIO のエディタ | 2025-11-25 から既定の新エディタ（Editor 5.0。旧エディタは 2026 年 5 月末に終了）の配置に作り直し |
| Wix のエディタ | 2 段の上部バー、左のアイコン列、パネル名・パーツの分類・サイトページ・メディアを 2025〜2026 年の日本語の画面写真どおりに |
| Figma | UI3（明るいタブバー・左のナビゲーションバー・下の浮いたツールバー・右パネル）、バリアブルの画面 |
| GTM・Tag Assistant・GA4・Gmail | 日本語版の画面写真どおりの構成と文言。画面に出る時刻はタスクバーの時計から計算 |

修正した不具合：
- 字幕をオフにすると、上へ移したキー表示の帯が画面の縦いっぱいに伸びていた（`body.no-captions .keystrip` の優先度。`shared/win11.css`）
- ec-daikoku-plugin のターミナルのパスが「C:workdaikoku-eccube」になっていた（`config.js` の `\` のエスケープ漏れ）
- wp-asianretreat-booking の通知メールで、テスト予約の氏名・電話・メール・住所がぼかされていなかった（`js/gmail.js` の `pii`）

確認できずに残した点（各画面の細部の文言など）は [docs/audit-2026-11-20.md](docs/audit-2026-11-20.md) にまとめています。

## Next.js への移行（2026-11-17）

| 以前（静的な HTML） | 現在（Next.js） |
| --- | --- |
| `index.html`（HTML・CSS・JS を 1 ファイルに 900 行） | `app/(site)/page.tsx` ＋ `components/home/*`（部品ごとに分割）＋ `home.css`。フォントは `next/font` で配信 |
| `watch.html` ＋ `shared/player.js` / `player.css` | `app/(player)/watch/[id]/page.tsx`（`/watch/<id>`、全動画を静的に生成）＋ `components/player/Player.tsx` |
| `data/videos.js` `links.js` `demos.js` `games.js`（`window.*` に代入） | `content/videos.ts` `sites.ts`（型付き。`lib/types.ts`）。タブの文言は `index.html` の中から `content/tabs.ts` へ |
| `data/timeline.js` `captures.js`（生成） | `generated/timeline.json` `captures.json` |
| `videos/<id>/` `shared/` `thumbs/` | `public/videos/<id>/` `public/shared/` `public/thumbs/` |
| `videos/<id>/README.md` | `docs/videos/<id>.md`（公開フォルダの外へ） |
| `videos/<id>/tools/`・`tools/.test/` | `tools/snapshots/<id>/`・`tools/snapshots/<id>/test/`（公開フォルダの外へ） |
| `package.json` の `snapshot:<id>` × 10 | `npm run snapshot -- <id>` 1 つ（取り込み方は id から自動で選択） |
| `tools/build-timeline.js` | `tools/timeline.js`（ほか `verify-video.js` `webp.js` `favicons.js` `snapshot.js` を追加） |
| JPEG・PNG・AVIF・GIF | WebP（上記） |
| ファビコンのないタブの地球儀（自作の図） | Chrome 本体のアイコン（Chromium のソースから） |
| makeshop の管理画面の URL `admin.makeshop.jp`（存在しないドメイン） | 実際の管理画面のドメイン `console.makeshop.jp`、タブのタイトルも実際の形式（「… - makeshop byGMO」） |
| 公開されている画面も見た目を似せた再現（テーマストア・GitHub・検証ツール・Sveltia CMS・WordPress の管理画面・Lighthouse・PDF ビューア・ログイン画面） | 本物の画面を取り込んで表示（上の「本物の画面と再現の区別」。取り込みのスクリプトは `tools/snapshots/<id>/`） |
| VS Code の見た目（以前の Dark+ 風の色・手描きのアイコン、動画ごとに別々） | 今の既定の見た目（Dark Modern の色・codicon・Seti のファイルアイコン・ミニマップ）を `public/shared/vscode.css` / `vscode.js` で 7 本に共通化 |
| Shopify・STUDIO・makeshop の画面にロゴなし | 各サービスの本物のロゴ（`public/shared/logos/`。makeshop の管理画面は管理画面自身のファイルから） |

移行前の静的版は `../movie-static-backup-2026-11-17.tar` に保存してあります。
