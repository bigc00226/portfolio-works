namespace SeisanPlan.Core;

/// <summary>設備に割り付けた 1 工程：段取り（SetupStart〜Start）と加工（Start〜End）</summary>
public sealed record Booking(
    string OrderNo, string ItemCode, int Seq, string Process, string Machine,
    DateTime SetupStart, DateTime Start, DateTime End, int SetupMinutes);

/// <summary>計画：設備ごとに割り付けた工程</summary>
public sealed class Plan(DateTime from)
{
    readonly List<Booking> bookings = [];

    public DateTime From { get; } = from;
    public IReadOnlyList<Booking> Bookings => bookings;

    public void Add(Booking b) => bookings.Add(b);

    /// <summary>設備が空く時刻と、最後に加工した品目</summary>
    public (DateTime Free, string? LastItem) State(string machine)
    {
        var last = bookings.Where(b => b.Machine == machine).MaxBy(b => b.End);
        return last is null ? (From, null) : (last.End, last.ItemCode);
    }

    /// <summary>注文の完了（最後の工程が終わる時刻）</summary>
    public DateTime? Completion(string orderNo) =>
        bookings.Where(b => b.OrderNo == orderNo).Max(b => (DateTime?)b.End);

    /// <summary>納期（その日のうち）に間に合わない注文</summary>
    public IEnumerable<Order> Late(IEnumerable<Order> orders) =>
        orders.Where(o => Completion(o.No) is { } done && DateOnly.FromDateTime(done) > o.Due);

    /// <summary>設備の日ごとの負荷（段取り＋加工の稼働時間）</summary>
    public Dictionary<DateOnly, TimeSpan> Load(string machine, WorkCalendar calendar) =>
        bookings.Where(b => b.Machine == machine)
            .SelectMany(b => calendar.WorkByDay(b.SetupStart, b.End))
            .GroupBy(x => x.Day)
            .ToDictionary(g => g.Key, g => g.Aggregate(TimeSpan.Zero, (a, x) => a + x.Work));
}
