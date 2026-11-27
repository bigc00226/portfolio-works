using Handy.Core;

namespace Handy.Tests;

public class RulesTests
{
    static DateTime At(int h, int m) => new(2026, 11, 12, h, m, 0);

    static OrderLine L(string name, string category, int qty, int price, int h, int m, Station st = Station.Kitchen) =>
        new() { Name = name, Category = category, Qty = qty, Price = price, Station = st, OrderedAt = At(h, m) };

    [Fact]
    public void 飲み放題は開始の時刻から90分()
    {
        // 予約の準備でコースと飲み放題を 11:40 に入力、乾杯（飲み放題の開始）は 12:05
        var check = new Check
        {
            SeatedAt = At(12, 0),
            DrinksStartedAt = At(12, 5),
            Lines = [L("昼宴会コース", "コース", 8, 3_980, 11, 40), L("飲み放題 90 分", "飲み放題", 8, 1_800, 11, 40, Station.Drink)],
        };
        var w = AllYouCanDrink.Window(check)!.Value;
        Assert.Equal(At(13, 20), w.LastOrder);
        Assert.Equal(At(13, 35), w.End);
    }

    [Fact]
    public void 飲み放題が始まる前は時間を出さない()
    {
        var check = new Check { SeatedAt = At(12, 0), Lines = [L("飲み放題 90 分", "飲み放題", 2, 1_800, 12, 1, Station.Drink)] };
        Assert.Null(AllYouCanDrink.Window(check));
    }

    [Fact]
    public void 割り勘を足すとお会計に一致する()
    {
        foreach (var (total, people) in new[] { (47_520, 8), (23_456, 3), (10_000, 4), (980, 3) })
            Assert.Equal(total, Billing.Split(total, people).Sum());
    }

    [Fact]
    public void 割り勘の端数は幹事が持つ() =>
        Assert.Equal([6_220, 5_900, 5_900, 5_900, 5_900, 5_900, 5_900, 5_900], Billing.Split(47_520, 8));

    [Fact]
    public void 伝票はキッチンとドリンクに分ける()
    {
        var slips = Slips.For(3, [L("唐揚げ", "フード", 1, 680, 12, 30), L("生ビール", "ドリンク", 2, 580, 12, 30, Station.Drink)], "端末 1", At(12, 30)).ToList();
        Assert.Equal([Station.Kitchen, Station.Drink], slips.Select(s => s.Station));
        Assert.Equal("生ビール × 2", slips[1].Body);
    }
}
