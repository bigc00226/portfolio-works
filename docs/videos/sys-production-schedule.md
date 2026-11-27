# 制作プロセス デモ — 自主開発（中小製造業向け）金属加工工場の生産計画システムの開発（設備の負荷・段取り・納期回答）

> 一覧ページ（`/`）と再生ページ（`/watch/sys-production-schedule`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/sys-production-schedule/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 8 分 29 秒 です。画面の時刻は 2026/11/06 7:00 から 9:42 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、金属加工工場の生産計画システム（ASP.NET Core ＋ Blazor ＋ EF Core）の **核心部分** を再生します。
工場（みほん製作所）・品目・設備・注文は **すべて架空** です（工場名は Web で検索して、同じ名前の実在の会社がないことを確かめました。得意先の名前は出していません）。

**要件・データ設計 → 稼働カレンダー → 段取りと割り付け → 設備の負荷と遅れ → 納期回答 → 動作確認**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/sys-production-schedule/project/`（完成形の .NET 10 のソリューション：`SeisanPlan.Core`（クラスライブラリ）・`SeisanPlan.Web`（Blazor Web App、対話型サーバー）・`SeisanPlan.Tests`（xUnit））と、動画の途中の状態（3 つのミスが残っている状態から順に直す）を作る `stages.js`。VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です（`TODO` の 2 か所は入力する前の状態で、入力・修正し終えると実際に動かしたコードと同じになります。再生中に照合しています）。ソリューションは `dotnet new`（sln・classlib・blazor --empty・xunit）のテンプレートから作り、EF Core のマイグレーションは `dotnet ef migrations add` が生成したものです。
  - **ターミナルの出力**：`dotnet ef database update`・`dotnet test`・`dotnet run`（起動と Ctrl+C での停止）の出力は、各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/sys-production-schedule/capture.js`。色も実際の出力のまま）。
  - **アプリの画面**：計画（ガントチャート・設備の負荷・注文）と納期回答の画面は、動いているアプリ（Blazor Server）を Chrome（ヘッドレス）で操作し、その時点の DOM と CSS を取り込んだものです（`js/site-snapshot.js`、スクリプトは除去）。「次へ」「納期を調べる」「受注」「取消」の後の画面は、Blazor が SignalR の回線で実際に描き直した後の画面です。ガントチャートはアプリが描いた SVG そのものです。
  - **3 つのミスは本当に起きたもの** です（テストと画面で見つけ、直した後のテストと画面も実際の結果）。
    1. 休憩・終業をまたぐ：`WorkCalendar.AddWork` が作業時間を時計の時刻に足していたため、11:30 から 1 時間の作業が 12:30 に、金曜 16:45 から 1 時間の作業が金曜 17:45 に終わった（昼休み・終業後・土日も作業に数えた）→ 稼働時間帯を順にたどり、終わらなければ残りを次の時間帯へ。
    2. 旋盤の二重の割り付け：設備を比べるために全部の旋盤で `Place` を呼び（`Select` … `MinBy` は 2 台とも試す）、`Place` が試すたびに予定に入れていたため、旋盤の工程が NL-1 と NL-2 の両方に入った（ガントチャートにも同じ注文が 2 台に並び、段取りの合計も 42:10 に）→ 試すだけの `Try` と、選んだ設備だけを予定に入れる `Add` に分ける（段取りの合計 42:10 → 33:10）。
    3. 納期回答でほかの注文が遅れる：回答を「新しい注文を先に割り付けたときの完了日」にしていたため、11/11（水） と回答して受注し、計画（納期の早い順）を立て直すと、納期遅れが 1 件から 2 件に増えた（SO-2611-006 が新しい注文に押し出された）→ その日を納期にして計画と同じ規則で計画し直し、どの注文も遅れない最初の稼働日を回答（11/16（月）。それより早い日は「11/11：SO-2611-006 が遅れる」「11/12・11/13：SO-2611-017（この注文）が遅れる」と表示）。引合い（FL-80・80 個）は、最初の版の問題が出る例として選んだものです。最初の取り込みで試したブラケット BR-12・60 個は、MC-1 の空いている時間（11/6）に収まり、最初の版でも遅れは出ませんでした。
  - 使ったもの：.NET SDK 10.0.404（ランタイム 10.0.15、`movie-work/toolchains`）・ASP.NET Core 10（Blazor Web App、対話型サーバー）・EF Core 10.0.15（Microsoft.EntityFrameworkCore.Sqlite・Design、dotnet-ef 10.0.15 はローカルツール）・SQLite（SQLitePCLRaw の e_sqlite3）・xUnit 2.9.3（xunit.runner.visualstudio 3.1.4・Microsoft.NET.Test.Sdk 17.14.1）。EF Core 11 は .NET 11 向けのため、.NET 10 に合う 10.0.15 を使っています。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。VS Code の C# と Razor の色分けと自動インデントは共通の部品（`public/shared/kit/kit.js`）による再現です。
  - ターミナルの名前（powershell・dotnet run）、作業フォルダーのパス（実際の作業フォルダーを `C:\dev\seisan-plan` と表示）。
  - `dotnet test` は MSBuild のターミナルロガーを有効にし（`MSBUILDTERMINALLOGGER=on`）、ASP.NET Core のログは色つき（`Logging__Console__FormatterOptions__ColorBehavior=Enabled`）で取り込みました。VS Code のターミナルで実行したときと同じ表示にするためで、動画のコマンドには付けていません。
  - **開発サーバーの停止**：動画の Ctrl+C は、取り込みでは `tools/snapshots/sys-production-schedule/ctrlc.ps1` が `dotnet run` のコンソールに本物の Ctrl+C（`CTRL_C_EVENT`）を送ったものです。表示している行（`Application is shutting down...`）はアプリ自身の出力です。
  - はじめは `dotnet watch`（ホットリロード）で取り込みましたが、ホットリロードの間は `SeisanPlan.Core` の obj の PDB が開いたままになり、`dotnet test` がライブラリをビルドし直せない（CS2012）ため、動画では `dotnet run` を止めて起動し直す流れにしました。
  - マイグレーションの名前の日時（`20261105093012_Initial`）は、動画の前日（11/5）に作ったことにして付け直しています（中身は `dotnet ef migrations add` が生成したまま）。
  - アプリの「いま」は `launchSettings.json` の `APP_NOW`（2026-11-06T07:00）で動画の日に合わせています（計画の起点）。
  - 入力欄への入力の途中経過、品目の選択（ドロップダウンの一覧は出さずに選んだ状態にしています）。操作の後は取り込んだ状態そのものに切り替えています。

## ぼかし（編集でかけたもの）

ありません。人の名前・得意先・住所は出てきません。アドレスバーは開発中の `localhost:4730` だけです。

## データについて

- 品目 6 つ（シャフト φ20・φ32・フランジ 80A・ブッシュ φ35・ブラケット・ベースプレート）、工程ごとの 1 個あたりの加工時間、段取り時間（工程ごとに 同じ品目 / 同じ材質 / 材質が変わる）、設備 5 台、注文 16 件（SO-2611-001〜016、納期 11/10〜11/26）は、このデモのために決めた架空の数字です。
- 稼働カレンダー：日勤 8:30〜17:15（休憩 10:00〜10:10・12:00〜12:45・15:00〜15:10）、マシニングは残業 17:30〜19:30、土日と祝日（11/23 勤労感謝の日）は休み、11/21（土）は出勤日。2026 年 11 月 23 日が勤労感謝の日（祝日）であることは国民の祝日に関する法律のとおりです。土曜出勤日は架空です。
- 計画の規則（前詰め・有限能力、納期の早い順、旋盤は早く終わる方、段取りは前の工程の後）は、このデモの要件として決めたものです（APS 製品の仕様に合わせたものではありません）。

## 録画の手順

1. `npm run dev` で一覧ページを開き、「金属加工工場の生産計画システムの開発（設備の負荷・段取り・納期回答）」を再生します（または `public/videos/sys-production-schedule/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件・データ設計 | VS Code | README と要件（工程・設備・稼働カレンダー・段取り・前詰め・納期回答）→ Core のモデル → DbContext（EF Core・SQLite）→ 開発用のデータ → Program.cs（DbContext のファクトリ・UseSeeding）→ `dotnet ef database update` | |
| 2 稼働カレンダー | VS Code | 稼働日・稼働時間帯・次の稼働時刻 → `AddWork` を入力 → `dotnet test --filter WorkCalendar` | **休憩・終業をまたぐ**（12:30・金曜 17:45）→ 稼働時間帯をたどる → 5 件とも合格 |
| 3 段取りと割り付け | VS Code・Chrome | 段取り時間 → Plan → スケジューラー（納期順・段取り → 加工）→ `Add` を入力 → `dotnet test --filter Scheduler` → `dotnet run` → ガントチャート | **旋盤の二重の割り付け**（2 台ともに同じ工程・段取りの合計 42:10）→ `Try` と `Add` に分ける → 5 件とも合格 → 起動し直してガントチャート（段取りの合計 42:10 → 33:10） |
| 4 設備の負荷と遅れ | Chrome | ガントチャート（休憩の網かけ・段取りの斜線・残業）→ 設備の負荷（MC-1 がほぼ 100%）→ 納期遅れ（SO-2611-007）→ 次の週 | |
| 5 納期回答 | VS Code・Chrome | 最初の版の納期回答 → 画面でフランジ FL-80 を 80 個 → 11/11（水） で受注 | **ほかの注文が遅れる**（遅れ 1 → 2 件）→ 取消 → テストでも失敗 → 計画と同じ規則で遅れない日を探す → 2 件とも合格 → 起動し直して 11/16（月） → 受注しても遅れは 1 件のまま |
| 6 動作確認 | Chrome・VS Code | 次の週（新しい注文が MC-1 の空きに入る）→ `dotnet test`（12 件すべて合格） | |

チャプター：0:00 オープニング／0:05 要件・データ設計／1:25 稼働カレンダー／2:36 段取りと割り付け／4:33 設備の負荷と遅れ／5:22 納期回答／7:59 動作確認

### 日本語入力（Microsoft IME と同じ流れ）

コードのコメントと文字列（「年先まで稼働日がありません」「で始めた場合の段取り・加工の時刻（予定にはまだ入れない）」「いま遅れている注文は、回答のせいではないので数えない」「が遅れる」など）は、ローマ字入力 → 変換 → 確定の流れで入力しています（`js/scenario.js` の `JA`）。

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。

## アプリと取り込みについて

- `source movie-work/toolchains/env.sh` の後、`node tools/snapshots/sys-production-schedule/capture.js [作業フォルダー]` で、作業フォルダーのソリューションを段階ごとに実行し直して `js/runs.js` と `js/site-snapshot.js` を作り直せます（ポート 4730 を使います）。続けて `node tools/snapshots/sys-production-schedule/build-files.js` で `js/files.js` を作り直します。
- 作業フォルダー（既定は `C:/Users/Administrator/Documents/movie-work/sys-production-schedule/seisan-plan`）に、ソリューションの bin・obj と SQLite のデータベースがあります。NuGet のパッケージと dotnet-ef は `movie-work/toolchains` のキャッシュに入り、このリポジトリの package.json・node_modules には何も追加していません。
- **SQLite**：EF Core の SQLite は SQLitePCLRaw の e_sqlite3（ネイティブの DLL、NuGet のキャッシュの中）で、そのまま動きました。DateOnly・TimeOnly は TEXT で保存されます。
- **Blazor Server と取り込み**：ページはサーバーで先に描かれ（プリレンダリング）、その後 SignalR の回線がつながってから操作できます。取り込みでは回線がつながるのを待ってからクリックし、描き直しが終わってから DOM を取り込んでいます。
- 範囲外（このデモでは作っていないもの）：ログイン、実績の取り込み（着手・完了の入力）と計画の固定、作業者や治具の制約、外注、材料の在庫・発注、計画の手での修正（ドラッグ）、得意先の管理。

## 使った素材のライセンス

- .NET SDK・ASP.NET Core・Blazor・EF Core（MIT）、SQLitePCLRaw（Apache-2.0）・SQLite（パブリックドメイン）、xUnit（Apache-2.0）。
- アプリのアイコン（`assets/app-icon.svg`）とアプリの画面のデザインは、このデモのために作ったものです（Bootstrap は使っていません）。
