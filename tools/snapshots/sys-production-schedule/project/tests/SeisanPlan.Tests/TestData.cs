using SeisanPlan.Core;

namespace SeisanPlan.Tests;

/// <summary>テスト用の小さな工場（日勤の稼働カレンダー・2026 年 11 月）</summary>
static class TestData
{
    public static DateTime At(int month, int day, int hour, int minute) => new(2026, month, day, hour, minute, 0);
    public static TimeSpan Min(double minutes) => TimeSpan.FromMinutes(minutes);

    // 日勤：8:30〜17:15（休憩 10:00〜10:10・12:00〜12:45・15:00〜15:10）
    public static readonly WorkPeriod[] DayShift =
    [
        P(8, 30, 10, 0), P(10, 10, 12, 0), P(12, 45, 15, 0), P(15, 10, 17, 15),
    ];

    public static readonly CalendarDay[] Days =
    [
        new() { Date = new(2026, 11, 21), Name = "土曜出勤", Workday = true },
        new() { Date = new(2026, 11, 23), Name = "勤労感謝の日" },
    ];

    public static WorkCalendar Calendar() => new(DayShift, Days);

    /// <summary>切断 1 台・旋盤 2 台・検査 1 台、品目は 3 つ</summary>
    public static Factory SmallFactory() => Factory.Create(
        items:
        [
            Item("SH-20", "S45C", ("切断", 1), ("旋盤", 4), ("検査", 1)),
            Item("SH-32", "S45C", ("切断", 1.5), ("旋盤", 6), ("検査", 1.5)),
            Item("BU-35", "SUS304", ("切断", 1), ("旋盤", 5), ("検査", 1)),
        ],
        machines: [M("SAW-1", "切断", 1), M("NL-1", "旋盤", 2), M("NL-2", "旋盤", 3), M("QC-1", "検査", 4)],
        periods: DayShift,
        days: Days,
        setups: [S("切断", 5, 5, 15), S("旋盤", 10, 30, 60), S("検査", 0, 5, 10)]);

    public static Order O(string no, string item, int qty, int month, int day) =>
        new() { No = no, ItemCode = item, Qty = qty, Due = new(2026, month, day) };

    static WorkPeriod P(int h1, int m1, int h2, int m2) => new() { Calendar = "日勤", Start = new(h1, m1), End = new(h2, m2) };

    static Item Item(string code, string material, params (string Process, double Minutes)[] steps) => new()
    {
        Code = code,
        Name = code,
        Material = material,
        Routing = [.. steps.Select((s, i) => new RoutingStep { ItemCode = code, Seq = (i + 1) * 10, Process = s.Process, MinutesPerPiece = s.Minutes })],
    };

    static Machine M(string code, string process, int sort) => new() { Code = code, Name = code, Process = process, Calendar = "日勤", Sort = sort };

    static SetupTime S(string process, int same, int material, int change) =>
        new() { Process = process, SameItem = same, SameMaterial = material, Change = change };
}
