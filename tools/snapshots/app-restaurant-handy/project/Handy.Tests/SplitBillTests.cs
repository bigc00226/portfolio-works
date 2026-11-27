using Bunit;
using Handy.Shared.Components;

namespace Handy.Tests;

/// <summary>割り勘の部品（Handy.Shared の SplitBill.razor）を bUnit で描いて確かめる</summary>
public class SplitBillTests : BunitContext
{
    [Fact]
    public void 割り勘の画面で足した額がお会計と一致する()
    {
        var cut = Render<SplitBill>(p => p.Add(x => x.Total, 47_520).Add(x => x.People, 8));
        Assert.Equal(8, cut.FindAll(".shares li").Count);
        Assert.Contains("47,520 円", cut.Find(".split-sum").TextContent);
        Assert.Contains("ok", cut.Find(".split-sum").ClassName);
    }

    [Fact]
    public void 人数を増やすと分け直す()
    {
        var cut = Render<SplitBill>(p => p.Add(x => x.Total, 10_000).Add(x => x.People, 3));
        cut.FindAll(".people button")[1].Click();
        Assert.Equal(4, cut.FindAll(".shares li").Count);
        Assert.Contains("10,000 円", cut.Find(".split-sum").TextContent);
    }
}
