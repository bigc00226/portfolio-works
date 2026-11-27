# モバイルアプリ開発プロセス デモ — HANDY DEMO（物流倉庫のハンディ端末アプリ・GS1 バーコードの検品・ロケーション・ピッキング）

> 一覧ページ（`/`）と再生ページ（`/watch/app-warehouse-handy`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/app-warehouse-handy/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME・通知）で、長さは 8 分 39 秒です（制作工程の一部を収録）。

**自主開発**のプロジェクトです（実在の依頼主・倉庫・物流会社・サイトはありません）。物流倉庫・3PL 向けに、Android のハンディ端末（スキャナーつき）で
入荷検品・ロケーション移動・ピッキングを行うアプリを Kotlin と Jetpack Compose で作る工程の一部です。
倉庫「サンプル物流 みほん倉庫」・仕入先「サンプル商事」・商品（デモ洗剤 詰替 1.0L など）・入荷予定・ケースのラベル・ロケーション・在庫・出荷は**すべて架空**です。
GTIN は GS1 の社内用（店内・社内で使う）範囲の先頭 20 で作った番号で、チェックデジットは計算どおりですが、実在の商品の番号ではありません。
アプリ名「HANDY DEMO」は、同じ名前の倉庫アプリが見つからないことを検索で確かめてから使っています（「Handy」を含む別のアプリはあります）。

画面の日付は 2026/11/10（火）17:40〜（途中でカット）。

## 最初に確認していただきたいこと（本物と再現）

| 画面 | 本物 / 再現 | 内容 |
| --- | --- | --- |
| コード（VS Code） | **本物** | 実際に書いて動かした Gradle のプロジェクト（作業フォルダ `C:/Users/Administrator/Documents/movie-work/app-warehouse-handy/handy-demo`、動画では `C:\dev\handy-demo`）。`core`（Kotlin/JVM：GS1 の読み取り・入荷検品の突き合わせ・ロケーション移動・S 字の順路）と `app`（Android：Jetpack Compose の画面・Room）。動画で入力したあとの内容は、再生のたびにプロジェクトのファイルと 1 文字ずつ照合しています（`npm run verify` が報告）。修正前の版（可変長の AI を最大の長さまで読む `elements`・DD=00 を扱わない `date`・重みを左から掛ける `checkDigitOk`）も、実際にテストした版です |
| ターミナル：`./gradlew :core:test`・`./gradlew :app:recordPaparazziDebug`・`git` | **本物** | 実行したときの出力そのまま（`js/outputs.js`）。テストの失敗（`expected:<LT2611A[]> but was:<LT2611A[␝172711303012]>`・`DateTimeException: Invalid value for DayOfMonth (valid values 1 - 28/31): 0`・`expected:<[DONE, WRONG_LOT, PARTIAL]> but was:<[WRONG_LOT, WRONG_LOT, WRONG_LOT]>`・JAN の `AssertionError`）は実際の出力。FNC1 の制御文字（GS、0x1D）は、ターミナルでは見えないため `␝` で表示しています。パス（作業フォルダ → `C:\dev\handy-demo`）だけ置き換えています |
| アプリの画面（エミュレーターの枠の中） | **本物（Paparazzi で描いた Compose）** | アプリの Compose の画面を、Paparazzi（Android の layoutlib を JVM の上で動かす描画）で状態ごとに描いたものです（`app/src/test/.../ScreensTest.kt` → `js/app-snapshot.js` と `assets/app/`。`tools/snapshots/app-warehouse-handy/capture.mjs`）。画面に出るデータは core の本物の処理で作っています：スキャナーの文字列（`]C1` + (01)(10) GS (17)(30)・`]E0` + JAN）を `Gs1.parse` で読み、`inspect`（入荷検品）・`move`（ロケーション移動）・`sShape`・`walkPath`（順路と距離）を通した結果。「読めない JAN」の画面は、チェックデジットの間違いがあったときのコードで描いたもの、ほかは修正後のコードで描いたものです。タップの領域は、描いたときの部品の位置（`Modifier.tapRegion` → `onGloballyPositioned`）です |
| 画面の間のタップ・スキャナー | 再現 | Paparazzi は画面を状態ごとに描くため、画面の間のタップ（メニュー → 入荷検品、戻る など）と、スキャナーで読む動作（トリガー）は再現です。スキャンのボタンを押すと、そのラベルを読んだあとの状態の描画に切り替えています |
| エミュレーターの枠・ステータスバー・ナビゲーションバー・起動画面 | 再現 | この PC には Android のエミュレーターがないため、アプリ（APK）は端末やエミュレーターでは動かしていません。Room の DAO・`MainActivity`（スキャナーの文字の受け取り）は KSP と Kotlin でコンパイルまでしたもので、端末の上では実行していません |
| Windows・VS Code の枠、時計 | 再現 | ほかの動画と同じ（VS Code のミニマップはオフ） |

- **GS1 のきまり**（GS1 General Specifications の該当部分だけを実装。GS1 の規格に完全に準拠しているとは言いません）：
  - AI：(00) SSCC 18 桁・(01) GTIN 14 桁・(11) 製造日・(17) 使用期限は長さが決まっている。(10) ロット（最大 20）・(21) シリアル（最大 20）・(30) 数量（最大 8）は可変長で、あとに AI が続くときは FNC1（スキャナーは GS = 0x1D で送る）で区切る。
  - (17) の日付 YYMMDD：DD=00 はその月の末日として扱う（日がないときは 00 にするきまり。この倉庫のアプリでは月末とする）。年の世紀は GS1 の決め方（今年から 51 年以上先は前の世紀、50 年以上前は次の世紀）。
  - GTIN のチェックデジット：右端のデータの桁から 3・1・3・1…の重みで合計し、10 からの差（GTIN-8・12・13・14 で同じ）。
  - スキャナーのシンボル識別子：`]C1`（GS1-128）・`]d2`（GS1 データマトリックス）・`]E0`（EAN-13 / JAN）。
- **倉庫のきまり（架空）**：入荷予定とロットが違うケース・受け入れの期限より短いケースは数に入れず「要確認」。S 字の順路は、ピックのある通路を手前から順に、奥へ・手前へと交互。歩く距離は、通路の間 3 m・棚 1 つ 1.2 m で、別の通路へは手前か奥の近いほうを回る目安です。
- **ツールとライセンス**：JDK 21（Temurin）、Gradle 9.5.0（プロジェクトの gradlew：`movie-work/toolchains/gradle-home` へ）、Android Gradle Plugin 9.3.1（`android.newDsl=false`・`android.builtInKotlin=false`：Paparazzi が以前の API を使うため）、Kotlin 2.4.20、KSP 2.3.14、Compose BOM 2026.09.00（Compose UI 1.12、Material 3）、Room 2.8.5、activity-compose 1.13.0、JUnit 4.13.2（EPL-1.0）、Paparazzi 2.0.0-alpha05.1（Apache-2.0、layoutlib 16.2.3：Android Open Source Project、Apache-2.0。画面の日本語は layoutlib に入っている Noto のフォント、SIL OFL）。Android SDK は toolchains の platform 37.0（最新の Compose BOM 2026.11.01 は compileSdk 37.1 が必要なため一つ前の BOM）。最初のビルドで Android Gradle Plugin が build-tools 36.0.0 を toolchains の SDK に入れました。
- git のコミットの作者は `dev`（`dev@example.invalid`）で、日時は動画の日に合わせています（取り込み用の作業リポジトリ）。

## ぼかし

ありません（人の名前・連絡先・公開中のアドレスは出てきません。倉庫・仕入先・商品はすべて架空）。

## 再生される内容

| STEP | 内容 | ミスと修正 |
| --- | --- | --- |
| 1 | 仕様（`docs/spec.md`：GS1-128 のケースのラベル・FNC1・DD=00・チェックデジット・入荷検品・ロケーション移動・S 字の順路・Room）、架空のデータ（`Samples.kt`）、AI の表。`elements` が未実装 | |
| 2 | スキャンした文字列を AI ごとに分ける `elements`（長さの決まっている AI はその長さ、可変長は最大の長さまで） | |
| 3 | 単体テスト（ケースのラベル・FNC1・DD=00・世紀・チェックデジット）→ `./gradlew :core:test --tests "*Gs1Test"` | **ロットが次の AI まで**：可変長のロットを FNC1 を見ずに 20 文字読み、期限と数量を飲み込んだ（`LT2611A␝172711303012`）→ FNC1（GS）か最後まで／**期限の DD=00**：2027 年 2 月 0 日を作ろうとして `DateTimeException` → その月の末日（`YearMonth.atEndOfMonth`）→ すべて成功 |
| 4 | 入荷検品の突き合わせ `inspect`（ロット違い・期限が短いものは数に入れない）とテスト（多すぎ・期限が短い・予定にない GTIN）→ 成功 | |
| 5 | Room（スキャンの記録は電波がなくても残す・在庫の移動は 1 つのトランザクション）、スキャナーの文字の受け取り（Enter まで・FNC1 は GS）、ロケーション移動 `move` → core のテストがすべて成功 | |
| 6 | 画面（Compose）と Paparazzi のテスト → `./gradlew :app:recordPaparazziDebug` → メニュー → 入荷検品（洗剤 12 → 48 / 48 個で完了・柔軟剤はロット違い・紙コップ 24 / 36 個）→ ロケーション移動（移動元 36 個・移動先 12 個） | |
| 7 | S 字の順路 `sShape` と道すじ `walkPath`（約 121 m、一覧の順なら 194 m）→ 棚で JAN をスキャン | **JAN のチェックデジット**：正しい JAN（2012345000018）が「チェックデジットが違います」— 重みを左から掛けていた（データが 13 桁の GTIN-14 では右からと同じになるため、ケースのラベルでは気づかなかった）→ テスト（バラの JAN）が失敗 → データの桁を逆順にしてから → 成功 → 画面を描き直すと次の棚 A-03-18 へ |
| 8 | コミット | |

ミスが起きると字幕が赤い「⚠」表示になり、該当箇所に赤い枠が出ます。修正すると緑の「✓ 修正」に変わります。

## キー操作・URL パラメータ

ほかの動画と同じです（Space 再生 / 一時停止、← / → 5 秒、R 最初から、C 字幕、H ヒント。`?t=秒`・`?from=シーン`・`?speed=1.3`・`?captions=0`・`?autoplay=1`）。`?regions=1` でアプリの画面のタップ領域に枠を出します。

シーン番号：0 イントロ / 1 仕様の確認 / 2 GS1 の読み取り / 3 テストで見つかった間違い / 4 入荷検品の突き合わせ / 5 Room とロケーション移動 / 6 Paparazzi で画面 / 7 ピッキングの順路 / 8 コミット

## 作り直すとき

- プロジェクト：`C:/Users/Administrator/Documents/movie-work/app-warehouse-handy/`（`handy-demo/` が動画のプロジェクト、`harness/final/` が最終版のファイルの控え、`shots-run1/`・`shots-run2/` が 2 回の Paparazzi の画面）。シェルごとに `source /c/Users/Administrator/Documents/movie-work/toolchains/env.sh`。
- 取り込み：`node tools/snapshots/app-warehouse-handy/capture.mjs`（テスト・Paparazzi・git のコミットまで。修正前の版を書き込んで動かし、最後に最終版へ戻して `gradlew --stop`）→ `npm run webp -- app-warehouse-handy`。全体で 5〜8 分。
- 確認：`npm run verify -- app-warehouse-handy`・`npm run check -- app-warehouse-handy`・`npm run pointer -- app-warehouse-handy`・`npm run timeline -- app-warehouse-handy`。
- 共通部品：エミュレーターの枠と画像の画面は `public/shared/mobile/mobile.js`。Kotlin（.kt / .kts）の色分けは `public/shared/kit/kit.js`（この動画で追加）。
