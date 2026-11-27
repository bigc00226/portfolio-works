namespace SeisanPlan.Core;

/// <summary>
/// 設備の稼働カレンダー：1 日の稼働時間帯（休憩はその間）・土日の休み・会社の休日と出勤日。
/// 時刻は工場の時刻（日本時間）のまま扱う。
/// </summary>
public sealed class WorkCalendar(IEnumerable<WorkPeriod> periods, IEnumerable<CalendarDay> days)
{
    readonly WorkPeriod[] periods = [.. periods.OrderBy(p => p.Start)];
    readonly Dictionary<DateOnly, CalendarDay> days = days.ToDictionary(d => d.Date);

    /// <summary>稼働日か（土日は休み。会社カレンダーの休日・出勤日が優先）</summary>
    public bool IsWorkday(DateOnly day) =>
        days.TryGetValue(day, out var d) ? d.Workday : day.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday);

    /// <summary>from より後に終わる稼働時間帯を、日をまたいで順に</summary>
    public IEnumerable<(DateTime Start, DateTime End)> PeriodsFrom(DateTime from)
    {
        var first = DateOnly.FromDateTime(from);
        for (var day = first; day < first.AddDays(366); day = day.AddDays(1))
        {
            if (!IsWorkday(day)) continue;
            foreach (var p in periods)
                if (day.ToDateTime(p.End) > from) yield return (day.ToDateTime(p.Start), day.ToDateTime(p.End));
        }
    }

    /// <summary>t が休憩・終業後・休日なら、次に稼働が始まる時刻</summary>
    public DateTime NextWorking(DateTime t)
    {
        var (start, _) = PeriodsFrom(t).First();
        return start > t ? start : t;
    }

    /// <summary>start から稼働時間で work だけ進めた時刻（休憩・夜・休日は数えない）</summary>
    public DateTime AddWork(DateTime start, TimeSpan work)
    {
        foreach (var (s, e) in PeriodsFrom(start))
        {
            var from = s > start ? s : start;
            if (from + work <= e) return from + work;
            work -= e - from;
        }
        throw new InvalidOperationException("1 年先まで稼働日がありません");
    }

    /// <summary>[from, to) の稼働時間を日ごとに（負荷の集計用）</summary>
    public IEnumerable<(DateOnly Day, TimeSpan Work)> WorkByDay(DateTime from, DateTime to) =>
        PeriodsFrom(from)
            .TakeWhile(p => p.Start < to)
            .Select(p => (Day: DateOnly.FromDateTime(p.Start), Work: (p.End < to ? p.End : to) - (p.Start > from ? p.Start : from)))
            .GroupBy(p => p.Day, p => p.Work)
            .Select(g => (g.Key, g.Aggregate(TimeSpan.Zero, (a, b) => a + b)));

    /// <summary>1 日の稼働時間（能力）</summary>
    public TimeSpan Capacity(DateOnly day) =>
        IsWorkday(day) ? periods.Aggregate(TimeSpan.Zero, (a, p) => a + (p.End - p.Start)) : TimeSpan.Zero;

    /// <summary>1 日の稼働時間帯（ガントチャートの休憩の網かけ用）</summary>
    public IEnumerable<(TimeOnly Start, TimeOnly End)> Periods => periods.Select(p => (p.Start, p.End));
}
