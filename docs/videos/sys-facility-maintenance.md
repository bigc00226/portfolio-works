# システム開発プロセス デモ — 点検・作業指示（ビル設備の保守点検・作業指示システム・定期点検の自動生成・技術者の割り当て・報告書）

> 一覧ページ（`/`）と再生ページ（`/watch/sys-facility-maintenance`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/sys-facility-maintenance/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME・通知）で、長さは 7 分 38 秒です（制作工程の一部を収録）。

**自主開発**のプロジェクトです（実在の依頼主・会社・ビルはありません）。ビルメンテナンス会社が、お客様のビルの設備を計画どおりに点検するための
社内システムを Ruby on Rails で作る工程の一部です。会社「サンプルビルサービス」、お客様「サンプル不動産」「みほん町商事」、ビル 4 棟（サンプル市の北区・南区）、
技術者 6 人、部品は**すべて架空**です（開発用のシードデータ）。会社名・お客様の名前は、同じ名前の会社が見つからないことを検索で確かめてから使っています。

画面の日付は 2026/11/14（土）07:30〜（途中でカット）。

## 最初に確認していただきたいこと（本物と再現）

| 画面 | 本物 / 再現 | 内容 |
| --- | --- | --- |
| コード（VS Code） | **本物** | 実際に書いて動かしたプロジェクト（作業フォルダ `C:/Users/Administrator/Documents/movie-work/sys-facility-maintenance/tenken`、動画では `C:\dev\tenken`）。Rails 8.1.4.1（Ruby 4.0.10・SQLite）、点検日の計算（`InspectionSchedule`）、技術者の割り当て（`TechnicianAssigner`）、毎朝の作業指示のジョブ（`GenerateWorkOrdersJob`・Solid Queue の定期タスク）、事務所・技術者・お客様の画面（ERB・Turbo Streams）、点検報告書（Prawn）、Minitest。動画で入力したあとの内容は、再生のたびにプロジェクトのファイルと 1 文字ずつ照合しています（`npm run verify` が報告）。修正前の版（31 日のない月を飛ばす計算・includes のないダッシュボード・全員が同じ "portal" の配信と購読）も、実際に動かした版です |
| ターミナル：`bin/rails test`・`bin/jobs`・`bin/rails runner`・ログの検索（`Select-String`）・`bin/rails server` のログ・`git` | **本物** | 実行したときの出力そのまま（`js/outputs.js`）。テストの失敗（11/30・2/28 がない、SQL の数が増える、お客様の stream に届かない）、Solid Queue の起動とジョブの実行・「作業指示：28 件を作成…」、サーバーの `Completed 200 OK … (N queries)`・`[ActionCable] Broadcasting to …` は実際の出力です。置き換えたのは、パス（作業フォルダ → `C:\dev\tenken`）・ポート（この PC では 4765 番 → Rails の既定の 3000）・この PC の名前（`DEV-PC`）・サーバーのログの「Started … at」の日時（取り込みは別の日に行ったため、動画の日と時刻に置き換え）だけです |
| 事務所の画面・お客様の画面（Chrome） | **本物** | 開発サーバーの画面を、取り込みのときにヘッドレス Chrome で実際に開いたもの（`js/web-snapshot.js`、`tools/snapshots/sys-facility-maintenance/capture.mjs` → `tools/mobile/capture.js`）。現場の報告のあとの行の変化（完了・時刻）とお客様の画面の「最近の点検の報告」は、Action Cable（WebSocket）で届いた Turbo Stream で実際に変わった画面です。別のお客様の画面に出た報告も、そのときの本物の画面です |
| 技術者の画面（スマホ） | **本物**（枠は再現） | 同じ開発サーバーの技術者の画面をスマホの大きさ（412×803）で開いて、報告のフォームに実際に入力・送信したもの（`js/phone-snapshot.js`）。エミュレーターの枠・Chrome のツールバー・ステータスバーは再現です |
| 点検報告書（PDF） | **本物** | Prawn と BIZ UDPゴシック（SIL Open Font License）でアプリがつくった PDF を、Chrome の PDF ビューアーで開いた画面（スクリーンショット） |
| アプリの「今日」 | 開発用に合わせたもの | 画面の日付と合うように、アプリは `APP_NOW`（開発・デモ用の設定、`app/models/clock.rb`）で 2026/11/14 の朝から進む時計を使っています |
| Windows・VS Code・Chrome の枠、時計 | 再現 | ほかの動画と同じ |

- Ruby と Rails は `movie-work/toolchains` の MSYS2 UCRT64 の Ruby 4.0.10（Rails 8.1.4.1 の gem はツールチェーンの gem のフォルダ、アプリの gem は `vendor/bundle`。ネイティブの gem は MSYS2 の gcc でビルド）。Puma の起動時の表示にある Ruby の日付（2026-11-19）は、この PC に入っている Ruby のものです（動画の日より新しい版）。
- Solid Queue は Windows ではプロセスを分けられない（fork がない）ため、`bin/jobs start --mode async`（同じプロセスのスレッドで動かす）で動かしています。
- git のコミットの作者は `dev`（`dev@example.invalid`）で、日時は動画の日に合わせています（取り込み用の作業リポジトリ）。

## ぼかし（編集でかけたもの）

| 箇所 | 内容 |
| --- | --- |
| 事務所の画面・技術者の画面 | 技術者の名前（架空の名前ですが、人の名前に見えるため） |
| アドレス | 開発環境の localhost:3000 だけで、公開中のサイトはありません |

## 再生される内容

| STEP | 内容 | ミスと修正 |
| --- | --- | --- |
| 1 | 仕様（`docs/spec.md`：お客様 → ビル → 設備、月次・年次・法定の点検計画、消防用設備等は機器点検 6 か月・総合点検 1 年、31 日のような日は月末、毎朝 6 時の作業指示、割り当ての決まり、報告はすぐに事務所とそのお客様へ）。モデル・割り当て（`TechnicianAssigner`）・画面・報告書 PDF はできている | |
| 2 | 点検日の計算（`InspectionSchedule#occurrences`：月次・年次・消防用設備等の 6 か月ごと、12 か月ごとの回は総合点検）と Minitest | **月末の点検**：「毎月 31 日」が 11 月（30 日まで）と 2 月に出ない — その月にない日を飛ばしていた → その月の末日（`day_in`）→ 11/30・12/31・1/31・2/28 |
| 3 | 毎朝 6 時のジョブ（`GenerateWorkOrdersJob`：30 日ぶん・計画と日付で一意・割り当て）、`config/recurring.yml`、ジョブのテスト → `bin/jobs start --mode async` → `bin/rails runner` でジョブを入れる → ログ：作業指示 28 件・未割当 2 件（資格のある人がその日は休み） | |
| 4 | `bin/rails server` → 事務所の画面（これから 1 週間の作業指示・未割当） | **N+1**：1 回の表示で SQL が行の数だけ増える（サーバーのログの `(N queries)`、ビル・お客様・設備・技術者・報告を 1 行ずつ）→ テスト（作業指示が増えても SQL の数は同じ）→ `includes` → 6 回 |
| 5 | 現場の報告：`after_create_commit` で作業指示を完了にして部品の在庫を減らし、事務所（`turbo_stream_from "office"`）とお客様の画面へ Turbo Stream → 技術者のスマホで報告（メモ・エアフィルター × 2）→ 事務所の行が「完了」に | **配信の宛先**：サンプル不動産のビルの報告が、みほん町商事の画面にも出た — 全員が同じ `"portal"` を購読・配信 → テスト（`assert_turbo_stream_broadcasts`）→ お客様ごとの stream（`[customer, :portal]`、署名つきの名前）→ 南区の技術者がみほん町商事のビルを報告 → みほん町商事の画面にだけ届く |
| 6 | 点検報告書（`InspectionReportPdf`：Prawn・BIZ UDPゴシック・ビルごと・月ごと）を Chrome の PDF ビューアーで | |
| 7 | すべてのテスト（Minitest 9 件）→ コミット | |

ミスが起きると字幕が赤い「⚠」表示になり、該当箇所に赤い枠が出ます。修正すると緑の「✓ 修正」に変わります。

## 法令について

- 消防用設備等の点検は、消防法第17条の3の3 に基づき、機器点検は 6 か月ごと、総合点検は 1 年ごと（平成16年5月31日消防庁告示第9号）。出典：東京消防庁「消防用設備等点検報告制度」、横浜市・秋田市・堺市の案内ページ。動画のシステムはこの周期で点検日を出すだけで、点検の内容や消防署への報告（特定防火対象物は 1 年に 1 回、それ以外は 3 年に 1 回）は扱っていません。
- 法令への準拠をうたうものではありません（点検計画の周期の例として使っています）。

## データ・ライセンス

| もの | 内容 |
| --- | --- |
| 会社・ビル・技術者・部品 | すべて架空（`db/seeds.rb`） |
| フォント | BIZ UDPゴシック（SIL Open Font License 1.1） |
| ライブラリ | Ruby on Rails・Turbo・Solid Queue（MIT）、Prawn（Ruby License / GPL）、prawn-table（Ruby License / GPL）、sqlite3（BSD-3） |

## キー操作・URL パラメータ

ほかの動画と同じです（Space 再生 / 一時停止、← / → 5 秒、R 最初から、C 字幕、H ヒント。`?t=秒`・`?from=シーン`・`?speed=1.3`・`?captions=0`・`?autoplay=1`）。

シーン番号：0 イントロ / 1 仕様の確認 / 2 点検日の計算 / 3 作業指示の自動生成 / 4 事務所の画面 / 5 現場の報告とライブ更新 / 6 報告書 PDF / 7 テスト・コミット

## 作り直すとき

- プロジェクト：`C:/Users/Administrator/Documents/movie-work/sys-facility-maintenance/`（`tenken/` が動画のプロジェクト、`harness/` が取り込みの最終版の控え・PDF）。Ruby は `movie-work/toolchains/env.sh` を読み込んだシェルで（ネイティブの gem は `msys2run`）。
- 取り込み：`node tools/snapshots/sys-facility-maintenance/capture.mjs`（修正前の版を書き込んで、テスト・Solid Queue・開発サーバー・画面の操作と撮影・PDF・git のコミットまで。最後に最終版へ戻します）→ `npm run webp -- sys-facility-maintenance`。
- 確認：`npm run verify -- sys-facility-maintenance`・`npm run check -- sys-facility-maintenance`・`npm run pointer -- sys-facility-maintenance`・`npm run timeline -- sys-facility-maintenance`。
- 共通部品：コードエディターの Ruby と ERB の色分けは `public/shared/kit/kit.js`、Ruby・ERB・Gemfile のアイコンは `public/shared/vscode.js` に追加しました。スマホの Chrome のツールバーはこの動画の `js/scenario.js`（`CH`）と `css/video.css`。
