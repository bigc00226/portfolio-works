# モバイルアプリ開発プロセス デモ — もちかえり（テイクアウト注文アプリ・注文のリアルタイム反映）

> 一覧ページ（`/`）と再生ページ（`/watch/app-takeout-order`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/app-takeout-order/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME・通知）で、長さは 8 分 7 秒 です（制作工程の一部を収録）。

**自主開発**のプロジェクトです（実在の依頼主・店舗・サイトはありません）。飲食店のテイクアウト向けに、
アプリ（React Native / Expo）で注文 → お店の注文ボード（Web）に即時表示 → 調理の状況がアプリに届く、までを作る工程の一部です。
店名「キッチンことり 本町店」・メニュー・お客様の名前と電話番号・注文は**すべて架空**です（開発用のシードデータ）。

画面の日付は 2026/11/02（月）16:00〜（途中でカット）。

## 最初に確認していただきたいこと（本物と再現）

| 画面 | 本物 / 再現 | 内容 |
| --- | --- | --- |
| コード（VS Code） | **本物** | 実際に書いて動かしたプロジェクト（作業フォルダ `C:/Users/Administrator/Documents/movie-work/app-takeout-order/mochikaeri`、動画では `C:\dev\mochikaeri`）。アプリ（Expo・React Native）、API サーバー（Node.js の http + ws + node:sqlite）、店舗の注文ボード（HTML/JS）、共有パッケージ（メニュー・カートの計算・受け取り枠）。動画で入力したあとの内容は、再生のたびにプロジェクトのファイルと 1 文字ずつ照合しています（`npm run verify` が報告）。修正前の版（品ごとに切り捨てる calcCart・`remaining > 0` の枠判定・注文番号で購読するフック）も、実際に動かした版です |
| ターミナル：`npm test`・`npm run seed`・`npm run server`（ログ）・`git commit` | **本物** | 実行したときの出力そのまま（`js/outputs.js`）。テストの失敗（内消費税 73 円 ≠ 74 円）、409（17:00 の枠は満席です（残り 3 品））、`node --watch` の再起動、WebSocket の接続・配信のログ（`接続 order=1042（該当する注文なし）`・`→ 1 clients` / `→ 2 clients`）は実際のサーバーの出力。パス（作業フォルダ → `C:\dev\mochikaeri`）とポート（この PC では 3000 番が使用中のため 3711 番で実行 → コードの既定の 3000 と表示）だけ置き換えています。取り込みツールが注文を読み直したリクエスト 1 行は省いています |
| アプリの画面（エミュレーターの中） | **本物** | プロジェクトのアプリのコードを react-native-web でブラウザー用にビルド（esbuild-wasm）し、上のサーバーにつないで実際に操作した画面（`js/app-snapshot.js`、`tools/snapshots/app-takeout-order/capture.mjs` → `tools/mobile/capture.js`）。メニュー・オプション・カートの金額と内消費税・受け取り枠の残り・注文番号・状況の表示は、アプリとサーバーの処理どおり。Android の文字（Roboto・Noto Sans）で描画。メニューの画像は仮のイラスト（プロジェクト内で作成） |
| 店舗の注文ボード（Chrome） | **本物** | プロジェクトの `server/public/board.*` を同じサーバーから開き、WebSocket で新しい注文・状況の変更を受け取った画面（`js/board-snapshot.js`）。「NEW」の印はボードの処理で 60 秒後に消えます（取り込みでも 60 秒待ってから撮影） |
| Expo CLI（Metro）の出力 | 再現 | Metro はネイティブのモジュール（lightningcss など）が必要なため、この PC では動かしていません。QR コードは Expo CLI と同じライブラリ（qrcode-terminal）で開発ビルドの URL から作った本物。モジュール数・ビルド時間は再現 |
| Android エミュレーターの枠・ステータスバー・通知の許可ダイアログ・Alert のダイアログ・プッシュ通知 | 再現 | Android SDK はこの PC に入れていません（ネイティブのバイナリのため）。ダイアログの文言はアプリの処理どおり（Alert の文言はサーバーが返した実際のメッセージ）。タスクバーのアイコンは Android のロボット（developer.android.com のファビコン） |
| プッシュ通知の配信と `[push] 200 …` のログ | 再現 | 実機・エミュレーターのプッシュトークンが必要なため。送る処理（`server/src/push.ts`：Expo Push API）は本物で、ブラウザー版のアプリではトークンが取れないため送っていません |
| Windows・VS Code・Chrome の枠、時計 | 再現 | ほかの動画と同じ |

- ネイティブのモジュール・SDK は使っていません（SQLite は Node.js 標準の node:sqlite、ビルドは esbuild-wasm）。
- 取り込みの作業中、npm がピア依存として react-native（ネイティブのバイナリ hermesc / dotslash を含む）を自動で入れたため、実行せずにすぐ削除し、`react-native-safe-area-context` はブラウザー描画用の小さな代わり（insets 0）にしました（`movie-work/app-takeout-order/harness/stubs`）。
- お名前「テスト」・電話番号「090-0000-0000」は開発中の入力の初期値（`__DEV__` のときだけ）。

## ぼかし（編集でかけたもの）

| 箇所 | 内容 |
| --- | --- |
| 店舗の注文ボード | お客様の名前と電話番号（架空のシードデータですが、個人情報に見えるため） |
| アドレス | 開発環境の localhost:3000・エミュレーターから見た 10.0.2.2・Metro の LAN アドレス（192.168.1.23）だけで、公開中のサイトはありません |

## 再生される内容

| STEP | 内容 | ミスと修正 |
| --- | --- | --- |
| 1 | 仕様（`docs/spec.md`：税込・軽減税率 8%・内消費税は税率ごとに1回・1枠12品まで・注文状況の購読）、共有パッケージの calcCart（まだ空） | |
| 2 | calcCart（オプション込みの単価・税率ごとの対象額と内消費税）と単体テスト（node:test） | **計算ミス**：レジの例 1,010 円で内消費税が 73 円（正しくは 74 円）— 品ごとに切り捨てて足していた → 税率ごとの合計から1回だけ計算・切り捨て → 8 件成功 |
| 3 | 開発用の注文データ（架空 41 件）、API サーバー（node --watch）、店舗の注文ボード、Expo（開発ビルド）で Android エミュレーターに → メニュー・オプション・カート（¥2,750・内消費税 ¥203） | |
| 4 | 受け取り時間（15分ごとの枠と残りの品数） | **枠の判定**：5点の注文で残り3品の 17:00 が選べた（確定時にサーバーが 409）→ カートの品数がまるごと入る枠だけ選べるように・テストを追加（node --watch で自動再起動）→ 17:00・17:15 は選べない |
| 5 | 注文の確定 → 店舗の注文ボードに即時表示（WebSocket）・アプリは受付済み #1042 | |
| 6 | 調理開始 → 受け取り可能（プッシュ通知） | **反映されない**：アプリが注文番号（1042）で購読していた（サーバーのログ：該当する注文なし・配信先 1）→ 注文の id で購読 → Fast Refresh でつなぎ直し、つないだ時点の状態（調理中）がすぐ届く |
| 7 | 受け渡し済み → テスト（9 件）→ コミット | |

ミスが起きると字幕が赤い「⚠」表示になり、該当箇所に赤い枠が出ます。修正すると緑の「✓ 修正」に変わります。

## キー操作・URL パラメータ

ほかの動画と同じです（Space 再生 / 一時停止、← / → 5 秒、R 最初から、C 字幕、H ヒント。`?t=秒`・`?from=シーン`・`?speed=1.3`・`?captions=0`・`?autoplay=1`）。

シーン番号：0 イントロ / 1 仕様の確認 / 2 カートの計算 / 3 アプリで注文 / 4 受け取り時間の枠 / 5 お店のボードへ /
6 状況のリアルタイム反映 / 7 テスト・コミット

## 作り直すとき

- プロジェクト：`C:/Users/Administrator/Documents/movie-work/app-takeout-order/`（`mochikaeri/` が動画のプロジェクト、`harness/` がブラウザー用ビルド（esbuild-wasm・react-native-web）とスタブ、`node_modules/` は作業フォルダだけ）。
- 取り込み：`node tools/snapshots/app-takeout-order/capture.mjs`（テストの実行・シード・サーバーの起動・アプリとボードの操作と撮影・git のコミットまで。修正前の版を書き込んで動かし、最後に最終版へ戻します）→ `npm run webp -- app-takeout-order`。
- 確認：`npm run verify -- app-takeout-order`・`npm run check -- app-takeout-order`・`npm run pointer -- app-takeout-order`・`npm run timeline -- app-takeout-order`。
- 共通部品（エミュレーターの枠・取り込んだ画面の表示・ターミナルの一覧・Expo の出力）は `public/shared/mobile/`、取り込みは `tools/mobile/capture.js`。
