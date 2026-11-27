# 生産計画（seisan-plan）

みほん製作所（架空）の金属加工の生産計画システム。注文と工程（切断 → 旋盤 → マシニング → 検査）から、
設備の稼働カレンダーと段取り時間を守って、前詰めで設備に割り付ける。納期遅れ・設備の負荷・納期回答まで。

- `src/SeisanPlan.Core` … 稼働カレンダー・段取り・スケジューラー・納期回答（DB に依存しない）
- `src/SeisanPlan.Web` … Blazor（サーバー）の画面と EF Core（SQLite）
- `tests/SeisanPlan.Tests` … xUnit

## 動かす

```powershell
dotnet tool restore
dotnet ef database update --project src/SeisanPlan.Web   # seisan.db を作って開発用のデータを入れる
dotnet watch --project src/SeisanPlan.Web                # http://localhost:4730
dotnet test
```

会社・品目・注文はすべて架空のデータです。
