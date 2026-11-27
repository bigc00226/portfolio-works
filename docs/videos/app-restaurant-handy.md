# 制作プロセス デモ — 自主開発（居酒屋・レストラン向け）飲食店のオーダー端末アプリの開発（卓の管理・飲み放題の時間・割り勘）

> 一覧ページ（`/`）と再生ページ（`/watch/app-restaurant-handy`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/app-restaurant-handy/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 28 秒 です。画面の時刻は 2026/11/12 11:35 から 13:42 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、飲食店のオーダー端末アプリ（.NET MAUI Blazor Hybrid と Web アプリ）の **核心部分** を再生します。
店（居酒屋みほん）・メニュー・卓・お客様・注文は **すべて架空** です（店名は Web で検索して、同じ名前の実在の店がないことを確かめました）。

**要件・データ設計 → 共通の画面（Razor）→ 飲み放題の時間 → 割り勘 → 二台の端末 → Android ビルドと確認**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/app-restaurant-handy/project/`（完成形）と、動画の途中の状態を作る `stages.js`。ソリューションは .NET 10 の公式テンプレート「.NET MAUI Blazor Hybrid and Web App」（`dotnet new maui-blazor-web -f net10.0 -int Server --empty`）から作り、`Handy.Core`（クラスライブラリ）と `Handy.Tests`（xUnit・bUnit）を足しました。画面（卓の一覧・注文・伝票の印刷プレビュー・会計と割り勘）は共通の Razor クラスライブラリ `Handy.Shared` にあり、店のサーバー `Handy.Web`（Blazor の Web アプリ・EF Core の SQLite・端末向けの API）と端末のアプリ `Handy`（.NET MAUI・BlazorWebView・Android）が同じ画面を使います。VS Code に出るファイルと入力するコードは `build-files.js` で作った `js/files.js` です（入力・修正し終えると実際に動かしたコードと同じになり、再生中に照合しています）。
  - **ターミナルの出力**：`dotnet ef database update`・`dotnet run`（起動と Ctrl+C での停止）・`dotnet test`・`dotnet build Handy -f net10.0-android` の出力は、各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/app-restaurant-handy/capture.js`）。
  - **スマホの画面**：共通の Razor の画面を **Web アプリ（Blazor のサーバー）で実際に動かし**、ヘッドレス Chrome をスマホの大きさ（412 × 859）にして本当にタップ・送信し、その時点の DOM と CSS を取り込んだものです（`js/app-snapshot.js`、`tools/mobile/capture.js`）。端末 2 は同じ Web アプリを開いたもう 1 つのタブです。MAUI のアプリでは、同じ Razor の部品が BlazorWebView（Android の WebView）の中に描かれます。
  - **Android 向けのビルドは本物** です（`dotnet build Handy -f net10.0-android`、APK ができるまで）。.NET MAUI のワークロード（maui-android）は `movie-work/toolchains` の dotnet の中に入れ、Android SDK の API 36 のプラットフォームは `InstallAndroidDependencies` で同じ toolchains の Android SDK に入れました。
  - **ミスは本当に起きたもの** です（テスト・画面・ビルドで見つけ、直した後のテストと画面も実際の結果）。
    1. 飲み放題の時間：90 分を「飲み放題を頼んだ時刻」から数えていたため、予約の準備で 11:20 に入力した昼宴会（乾杯 11:45）のラストオーダーが 12:35・終わりが 12:50 になった（25 分早い）→ 開始（乾杯）の時刻 `DrinksStartedAt` から数える（LO 13:00・終わり 13:15）。
    2. 割り勘：1 人あたりを 100 円単位に四捨五入して人数分並べていたため、47,520 円を 8 人で割ると 5,900 × 8 = 47,200 円になり、お会計より 320 円少なかった（xUnit と、bUnit で描いた割り勘の部品のテストが失敗）→ 切り捨てて等分し、残りは幹事（幹事 6,220 円・ほか 5,900 円）。
    3. 2 台の端末で注文が消える：端末が開いたときの伝票に注文を足して伝票ごと保存していた（明細は JSON の列）。`Version` は増やしていたが EF Core の同時実行トークンにしていなかったため、端末 1 のハイボールの後に端末 2 が枝豆を送ると、端末 1 のハイボールが伝票から消えた（ドリンクの伝票は出ているのに会計に載らない）→ `Version` を `IsConcurrencyToken()` にし、`DbUpdateConcurrencyException` のときは伝票を読み直して、その端末の注文だけ足し直す。
    4. （ビルド）Android 向けのビルドで `MenuItem` が `Microsoft.Maui.Controls.MenuItem` とぶつかった（MAUI の暗黙の using）→ using の別名。
  - 使ったもの：.NET SDK 10.0.404・.NET MAUI ワークロード maui-android（10.0.110、Microsoft.Android.Sdk 36.1.118）・ASP.NET Core 10（Blazor）・EF Core 10.0.15（SQLite）・xUnit 2.9.3・bUnit 2.15.2・Android SDK（platforms;android-36 と android-37、build-tools 37）・Temurin JDK 21。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。C# と Razor の色分けは共通の部品（`public/shared/kit/kit.js`）による再現です。
  - **スマホの枠**：右の枠（エミュレーターの枠・ステータスバー）は再現です。**Android の実機・エミュレーターでは動かしていません**（この PC には実機もエミュレーターもありません。Android はビルドまで）。枠の中は Web アプリをスマホの大きさで開いた本物の画面です。端末 2 の Chrome の「スマホ表示」の帯も再現です。
  - ターミナルの名前、作業フォルダーのパス（`C:\dev\order-handy` と表示）。`dotnet test` などは MSBuild のターミナルロガーを有効にし、ASP.NET Core のログは色つきで取り込みました（動画のコマンドには付けていません）。
  - 店の時計：アプリの時刻は、サーバーを起動するたびに環境変数 `APP_NOW` で動画の時刻に合わせました（起動後はその時刻から進みます）。
  - Ctrl+C：取り込みでは `tools/snapshots/app-restaurant-handy/ctrlc.ps1` が `dotnet run` のコンソールに本物の Ctrl+C を送っています。テストは `Handy.Web` もビルドする（サーバーが実行中だとファイルが使用中になる）ため、修正後のテストの前にサーバーを止めています。
  - マイグレーションの名前の日時（`20261111083012_Initial`）は、動画の前日に作ったことにして付け直しています。
  - タップの途中経過（タップの後は、そのとき取り込んだ画面そのものに切り替えています）。

## ぼかし（編集でかけたもの）

ありません。お客様の名前・電話番号は出てきません。アドレスは開発中の `localhost:4731` だけです。

## データについて

- メニュー（昼宴会コース 3,980 円・飲み放題 90 分 1,800 円・唐揚げ 680 円 など、税込）、卓 6 つ、昼宴会 8 名・卓 2・卓 3 の伝票は、このデモのために決めた架空のデータです。
- 飲み放題の時間（開始から 90 分・ラストオーダーは 15 分前）・割り勘（100 円単位・端数は幹事）のルールは、このデモの要件として決めたものです。

## 録画の手順

1. `npm run dev` で一覧ページを開き、「飲食店のオーダー端末アプリの開発（卓の管理・飲み放題の時間・割り勘）」を再生します（または `public/videos/app-restaurant-handy/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件・データ設計 | VS Code | README と要件 → ソリューション（Shared・Web・MAUI・Core・Tests）→ 伝票のモデル → EF Core（明細は JSON 列）→ 開発用データ → `dotnet ef database update` | |
| 2 共通の画面（Razor） | VS Code・スマホ | 飲み放題の時刻（`Window`）を入力 → 注文の画面（Razor）→ MAUI の BlazorWebView → `dotnet run` → 卓の一覧 → 卓 2 に注文・送信 → 伝票の印刷プレビュー | |
| 3 飲み放題の時間 | スマホ・VS Code | 座敷 6 の飲み放題が 12:50 終わり → テスト | **頼んだ時刻から数えた** → 開始（乾杯）から → 合格 → LO 13:00・終わり 13:15 |
| 4 割り勘 | スマホ・VS Code | 座敷 6 の会計 47,520 円を 8 人で → bUnit・xUnit | **足すと 47,200 円** → 切り捨てて端数は幹事 → 合格 → 幹事 6,220 円・ほか 5,900 円、別会計 |
| 5 二台の端末 | スマホ・Chrome・VS Code | 端末 1 と端末 2 が卓 3 を開く → ハイボール・枝豆を送信 | **ハイボールが消えた**（伝票は出ている）→ テスト → 同時実行トークンと読み直し → 合格 → もう一度送ると「読み直して追加しました」・両方残る |
| 6 Android ビルドと確認 | VS Code | MAUI の端末（API につなぐ）→ `dotnet test`（すべて合格）→ `dotnet build Handy -f net10.0-android` | **MenuItem の名前の衝突** → using の別名 → ビルド成功 |

チャプター：0:00 オープニング／0:05 要件・データ設計／1:08 共通の画面（Razor）／2:21 飲み放題の時間／3:05 割り勘／4:17 二台の端末／6:25 Android ビルドと確認

### 日本語入力（Microsoft IME と同じ流れ）

コードの文字列とコメント（「飲み放題」「ほかの端末が先に送っていた（Version が変わっている）：伝票を読み直して、この端末の注文だけ足し直す」など）は、ローマ字入力 → 変換 → 確定の流れで入力しています（`js/scenario.js` の `JA`）。

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。

## アプリと取り込みについて

- `source movie-work/toolchains/env.sh` の後、`node tools/snapshots/app-restaurant-handy/capture.js [作業フォルダー]` で、作業フォルダーのソリューションを段階ごとに実行し直して `js/runs.js` と `js/app-snapshot.js` を作り直せます（ポート 4731 を使います。最後に Android 向けのビルドを 2 回行い、数分かかります）。続けて `node tools/snapshots/app-restaurant-handy/build-files.js` で `js/files.js` を作り直します。
- 作業フォルダー（既定は `C:/Users/Administrator/Documents/movie-work/app-restaurant-handy/order-handy`）に、ソリューションの bin・obj（APK を含む）と SQLite のデータベースがあります。NuGet のパッケージ・dotnet-ef・MAUI のワークロード・Android SDK は `movie-work/toolchains` の中にあり、このリポジトリの package.json・node_modules には何も追加していません。
- MAUI のプロジェクトは、この PC では Android だけをビルドするように `TargetFrameworks` を `net10.0-android` にしています（iOS・Mac Catalyst は Mac が必要。Windows 版は作っていません）。端末のアプリは店のサーバーの API（`http://10.0.2.2:4731/`、Android エミュレーターから見た PC。店では店内 LAN のアドレス）につなぎます。実機・エミュレーターでの動作は確かめていません。
- 範囲外（このデモでは作っていないもの）：ログイン、レシートプリンターへの実際の印刷、キッチンのディスプレイ、決済、売上の集計、席の予約。

## 使った素材のライセンス

- .NET SDK・.NET MAUI・ASP.NET Core・Blazor・EF Core（MIT）、SQLitePCLRaw（Apache-2.0）・SQLite（パブリックドメイン）、xUnit（Apache-2.0）、bUnit（MIT）、Android SDK（Android Software Development Kit License Agreement、ライセンスは toolchains の導入時に同意済み）。
- アプリのアイコン（`assets/app-icon.svg`）とアプリの画面のデザインは、このデモのために作ったものです。
