using SeisanPlan.Core;
using static SeisanPlan.Tests.TestData;

namespace SeisanPlan.Tests;

public class PromiseTests
{
    readonly Factory factory = SmallFactory();
    static readonly DateTime From = At(11, 6, 8, 30);

    PromiseResult Ask(Order[] orders, Order inquiry) =>
        new Promiser(new Scheduler(factory), Calendar()).Answer(orders, inquiry, From);

    [Fact]
    public void 空いていれば先に作ったときの日を回答する()
    {
        var answer = Ask([], O("NEW", "SH-20", 40, 12, 31));
        Assert.Equal(new DateOnly(2026, 11, 6), answer.Due);
    }

    [Fact]
    public void 回答した納期で受けてもほかの注文が遅れない()
    {
        Order[] orders = [O("T-1", "SH-20", 120, 11, 9), O("T-2", "BU-35", 120, 11, 10), O("T-3", "SH-32", 80, 11, 10)];
        var inquiry = O("NEW", "BU-35", 150, 12, 31);
        var answer = Ask(orders, inquiry);

        inquiry.Due = answer.Due;
        var plan = new Scheduler(factory).Run([.. orders, inquiry], From);
        Assert.Empty(plan.Late([.. orders, inquiry]).Select(o => $"{o.No}（納期 {o.Due:M/d}・完了 {plan.Completion(o.No):M/d HH:mm}）"));
    }
}
