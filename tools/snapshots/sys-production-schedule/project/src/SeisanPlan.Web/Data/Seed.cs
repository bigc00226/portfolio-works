using SeisanPlan.Core;

namespace SeisanPlan.Web.Data;

/// <summary>開発用のデータ（みほん製作所・架空）。dotnet ef database update のときに入る（UseSeeding）</summary>
public static class Seed
{
    public static void Run(PlanDb db)
    {
        if (db.Items.Any()) return;

        // 品目と工程（1 個あたりの分）：切断 → 旋盤 → マシニング → 検査
        db.Items.AddRange(
            Item("SH-20", "シャフト φ20", "S45C", ("切断", 1.0), ("旋盤", 4.0), ("マシニング", 3.0), ("検査", 1.0)),
            Item("SH-32", "シャフト φ32", "S45C", ("切断", 1.5), ("旋盤", 6.0), ("マシニング", 4.0), ("検査", 1.5)),
            Item("FL-80", "フランジ 80A", "SS400", ("切断", 2.0), ("旋盤", 8.0), ("マシニング", 6.0), ("検査", 2.0)),
            Item("BU-35", "ブッシュ φ35", "SUS304", ("切断", 1.0), ("旋盤", 5.0), ("検査", 1.0)),
            Item("BR-12", "ブラケット", "A5052", ("切断", 1.5), ("マシニング", 7.0), ("検査", 1.5)),
            Item("PL-60", "ベースプレート", "A5052", ("切断", 2.0), ("マシニング", 10.0), ("検査", 2.0)));

        db.Machines.AddRange(
            new Machine { Code = "SAW-1", Name = "バンドソー", Process = "切断", Calendar = "日勤", Sort = 1 },
            new Machine { Code = "NL-1", Name = "CNC 旋盤 1 号機", Process = "旋盤", Calendar = "日勤", Sort = 2 },
            new Machine { Code = "NL-2", Name = "CNC 旋盤 2 号機", Process = "旋盤", Calendar = "日勤", Sort = 3 },
            new Machine { Code = "MC-1", Name = "立形マシニング", Process = "マシニング", Calendar = "日勤＋残業", Sort = 4 },
            new Machine { Code = "QC-1", Name = "検査（三次元測定）", Process = "検査", Calendar = "日勤", Sort = 5 });

        // 稼働カレンダー：日勤 8:30〜17:15（休憩 10:00・12:00〜12:45・15:00）、マシニングは残業 17:30〜19:30
        foreach (var cal in new[] { "日勤", "日勤＋残業" })
            db.WorkPeriods.AddRange(P(cal, 8, 30, 10, 0), P(cal, 10, 10, 12, 0), P(cal, 12, 45, 15, 0), P(cal, 15, 10, 17, 15));
        db.WorkPeriods.Add(P("日勤＋残業", 17, 30, 19, 30));
        db.CalendarDays.AddRange(
            new CalendarDay { Date = new(2026, 11, 21), Name = "土曜出勤", Workday = true },
            new CalendarDay { Date = new(2026, 11, 23), Name = "勤労感謝の日" },
            new CalendarDay { Date = new(2026, 12, 29), Name = "年末年始休業" });

        // 段取り時間（分）：同じ品目 / 同じ材質 / 材質が変わる
        db.SetupTimes.AddRange(
            S("切断", 5, 5, 15), S("旋盤", 10, 30, 60), S("マシニング", 15, 40, 75), S("検査", 0, 5, 10));

        db.Orders.AddRange(
            O("SO-2611-001", "SH-20", 80, 11, 10, 10, 20),
            O("SO-2611-002", "BR-12", 40, 11, 10, 10, 22),
            O("SO-2611-003", "FL-80", 30, 11, 11, 10, 23),
            O("SO-2611-004", "BU-35", 120, 11, 11, 10, 26),
            O("SO-2611-005", "PL-60", 30, 11, 12, 10, 27),
            O("SO-2611-006", "SH-32", 60, 11, 12, 10, 28),
            O("SO-2611-007", "BR-12", 60, 11, 12, 10, 29),
            O("SO-2611-008", "SH-20", 100, 11, 16, 10, 30),
            O("SO-2611-009", "FL-80", 40, 11, 17, 11, 2),
            O("SO-2611-010", "PL-60", 24, 11, 18, 11, 2),
            O("SO-2611-011", "BU-35", 80, 11, 18, 11, 4),
            O("SO-2611-012", "SH-32", 50, 11, 19, 11, 4),
            O("SO-2611-013", "BR-12", 50, 11, 20, 11, 5),
            O("SO-2611-014", "SH-20", 60, 11, 24, 11, 5),
            O("SO-2611-015", "FL-80", 36, 11, 25, 11, 5),
            O("SO-2611-016", "PL-60", 30, 11, 26, 11, 5));
        db.SaveChanges();
    }

    static Item Item(string code, string name, string material, params (string Process, double Minutes)[] steps) => new()
    {
        Code = code,
        Name = name,
        Material = material,
        Routing = [.. steps.Select((s, i) => new RoutingStep { ItemCode = code, Seq = (i + 1) * 10, Process = s.Process, MinutesPerPiece = s.Minutes })],
    };

    static WorkPeriod P(string cal, int h1, int m1, int h2, int m2) => new() { Calendar = cal, Start = new(h1, m1), End = new(h2, m2) };

    static SetupTime S(string process, int same, int material, int change) =>
        new() { Process = process, SameItem = same, SameMaterial = material, Change = change };

    static Order O(string no, string item, int qty, int dueMonth, int dueDay, int recMonth, int recDay) =>
        new() { No = no, ItemCode = item, Qty = qty, Due = new(2026, dueMonth, dueDay), Received = new(2026, recMonth, recDay) };
}
