using SeisanPlan.Core;
using static SeisanPlan.Tests.TestData;

namespace SeisanPlan.Tests;

public class SchedulerTests
{
    readonly Factory factory = SmallFactory();

    Plan Run(params Order[] orders) => new Scheduler(factory).Run(orders, At(11, 6, 8, 30));

    [Fact]
    public void 段取りは直前の品目で決まる()
    {
        Assert.Equal(Min(60), factory.Setups.Of("旋盤", null, "SH-20"));      // その設備で最初
        Assert.Equal(Min(10), factory.Setups.Of("旋盤", "SH-20", "SH-20"));   // 同じ品目
        Assert.Equal(Min(30), factory.Setups.Of("旋盤", "SH-20", "SH-32"));   // 同じ材質（S45C）
        Assert.Equal(Min(60), factory.Setups.Of("旋盤", "SH-20", "BU-35"));   // 材質が変わる
    }

    [Fact]
    public void 前の工程が終わってから次の工程()
    {
        var plan = Run(O("T-1", "SH-20", 40, 11, 10));
        var steps = plan.Bookings.OrderBy(b => b.Seq).ToList();
        Assert.Equal(["切断", "旋盤", "検査"], steps.Select(b => b.Process));
        for (var i = 1; i < steps.Count; i++)
            Assert.True(steps[i].SetupStart >= steps[i - 1].End, $"{steps[i].Process} が前の工程の終わる前に始まる");
    }

    [Fact]
    public void 各工程はちょうど1回だけ割り付ける()
    {
        var plan = Run(O("T-1", "SH-20", 40, 11, 10), O("T-2", "BU-35", 60, 11, 10), O("T-3", "SH-32", 30, 11, 11));
        var twice = plan.Bookings.GroupBy(b => $"{b.OrderNo} {b.Process}")
            .Where(g => g.Count() > 1)
            .Select(g => $"{g.Key}：{string.Join("・", g.Select(b => b.Machine))}");
        Assert.Empty(twice);
    }

    [Fact]
    public void 同じ設備の作業は重ならない()
    {
        var plan = Run(O("T-1", "SH-20", 40, 11, 10), O("T-2", "BU-35", 60, 11, 10), O("T-3", "SH-32", 30, 11, 11), O("T-4", "SH-20", 80, 11, 12));
        foreach (var m in plan.Bookings.GroupBy(b => b.Machine))
        {
            var list = m.OrderBy(b => b.SetupStart).ToList();
            for (var i = 1; i < list.Count; i++)
                Assert.True(list[i].SetupStart >= list[i - 1].End, $"{m.Key}：{list[i - 1].OrderNo} と {list[i].OrderNo} が重なる");
        }
    }

    [Fact]
    public void 納期に間に合わない注文がわかる()
    {
        Order[] orders = [O("T-1", "SH-20", 200, 11, 6), O("T-2", "BU-35", 20, 11, 13)];
        var plan = Run(orders);
        Assert.Equal(["T-1"], plan.Late(orders).Select(o => o.No));
    }
}
