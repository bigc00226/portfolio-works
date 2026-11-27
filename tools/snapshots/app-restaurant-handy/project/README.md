# オーダー端末（order-handy）

居酒屋みほん（架空）のオーダー端末。.NET MAUI Blazor Hybrid and Web App で、画面は共通の Razor クラスライブラリにある。

- `Handy.Shared` … 画面（卓の一覧・注文・伝票の印刷プレビュー・会計と割り勘）。Razor クラスライブラリ
- `Handy.Web` … 店のサーバー：同じ画面を Blazor（サーバー）で出し、端末向けの API も持つ。EF Core（SQLite）
- `Handy` … 端末のアプリ（.NET MAUI・Android）。BlazorWebView で同じ画面を出し、店のサーバーの API につなぐ
- `Handy.Core` … 飲み放題の時間・会計と割り勘・伝票の振り分け（DB にも画面にも依存しない）
- `Handy.Tests` … xUnit と bUnit

## 動かす

```powershell
dotnet tool restore
dotnet ef database update --project Handy.Web   # handy.db を作って開発用のデータを入れる
dotnet run --project Handy.Web                   # http://localhost:4731（スマホの大きさで開く）
dotnet test Handy.Tests
dotnet build Handy -f net10.0-android            # 端末のアプリ（Android）
```

店・メニュー・お客様はすべて架空のデータです。
