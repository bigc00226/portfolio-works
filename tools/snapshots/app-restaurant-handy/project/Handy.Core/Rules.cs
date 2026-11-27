namespace Handy.Core;

/// <summary>飲み放題：開始（乾杯）から 90 分、ラストオーダーは終わりの 15 分前</summary>
public static class AllYouCanDrink
{
    public static readonly TimeSpan Length = TimeSpan.FromMinutes(90);
    public static readonly TimeSpan LastOrderBefore = TimeSpan.FromMinutes(15);

    /// <summary>ラストオーダーと終わりの時刻（飲み放題がない・まだ始まっていなければ null）</summary>
    public static (DateTime LastOrder, DateTime End)? Window(Check check)
    {
        var plan = check.Lines.FirstOrDefault(l => l.Category == "飲み放題");
        if (plan is null || check.DrinksStartedAt is null) return null;
        var end = check.DrinksStartedAt.Value + Length;
        return (end - LastOrderBefore, end);
    }
}

/// <summary>会計：合計（税込）・別会計の明細・割り勘（端数は幹事）</summary>
public static class Billing
{
    public static int Total(IEnumerable<OrderLine> lines) => lines.Sum(l => l.Price * l.Qty);

    /// <summary>割り勘：unit 円単位で切り捨てて等分し、端数は幹事（1 人目）が持つ。足すと必ず total</summary>
    public static int[] Split(int total, int people, int unit = 100)
    {
        if (people < 1) throw new ArgumentOutOfRangeException(nameof(people));
        var each = total / people / unit * unit;
        var shares = Enumerable.Repeat(each, people).ToArray();
        shares[0] += total - each * people;
        return shares;
    }
}

/// <summary>伝票の文面：出し先ごとに、送った明細を 58 mm のレシート幅で</summary>
public static class Slips
{
    public static IEnumerable<Slip> For(int tableNo, IReadOnlyList<OrderLine> sent, string terminal, DateTime at) =>
        sent.GroupBy(l => l.Station).Select(g => new Slip
        {
            TableNo = tableNo,
            Station = g.Key,
            PrintedAt = at,
            Terminal = terminal,
            Body = string.Join("\n", g.Select(l => $"{l.Name} × {l.Qty}")),
        });

    public static string Title(Station s) => s == Station.Kitchen ? "キッチン" : "ドリンク";
}
