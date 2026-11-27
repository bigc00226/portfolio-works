using SeisanPlan.Core;
using static SeisanPlan.Tests.TestData;

namespace SeisanPlan.Tests;

public class WorkCalendarTests
{
    readonly WorkCalendar cal = Calendar();

    [Fact]
    public void 稼働時間の中ならそのまま進む() =>
        Assert.Equal(At(11, 6, 9, 30), cal.AddWork(At(11, 6, 8, 30), Min(60)));

    [Fact]
    public void 昼休みをまたぐと休憩の分だけ遅く終わる() =>
        Assert.Equal(At(11, 6, 13, 15), cal.AddWork(At(11, 6, 11, 30), Min(60)));

    [Fact]
    public void 終業をまたぐと次の稼働日の朝に続く() =>
        Assert.Equal(At(11, 9, 9, 0), cal.AddWork(At(11, 6, 16, 45), Min(60)));   // 金曜 16:45 から 1 時間 → 月曜 9:00

    [Fact]
    public void 休憩や休日なら次の稼働時間から()
    {
        Assert.Equal(At(11, 6, 12, 45), cal.NextWorking(At(11, 6, 12, 10)));
        Assert.Equal(At(11, 21, 8, 30), cal.NextWorking(At(11, 20, 17, 15)));   // 11/21（土）は出勤日
        Assert.Equal(At(11, 24, 8, 30), cal.NextWorking(At(11, 21, 18, 0)));    // 日曜と勤労感謝の日は休み
    }

    [Fact]
    public void 日ごとの稼働時間()
    {
        Assert.Equal(Min(460), cal.Capacity(new DateOnly(2026, 11, 6)));
        Assert.Equal(TimeSpan.Zero, cal.Capacity(new DateOnly(2026, 11, 23)));
    }
}
