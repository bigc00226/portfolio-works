namespace SeisanPlan.Core;

/// <summary>段取り時間：その設備で直前に加工した品目で決まる（同じ品目・同じ材質・材質が変わる）</summary>
public sealed class SetupTable(IEnumerable<SetupTime> rows, IReadOnlyDictionary<string, Item> items)
{
    readonly Dictionary<string, SetupTime> rows = rows.ToDictionary(r => r.Process);

    public TimeSpan Of(string process, string? previousItem, string item)
    {
        var r = rows[process];
        var minutes = previousItem == item ? r.SameItem
            : previousItem is not null && items[previousItem].Material == items[item].Material ? r.SameMaterial
            : r.Change;
        return TimeSpan.FromMinutes(minutes);
    }
}

/// <summary>工場の基準情報：品目と工程・設備・稼働カレンダー・段取り時間</summary>
public sealed class Factory
{
    public required IReadOnlyDictionary<string, Item> Items { get; init; }
    public required IReadOnlyList<Machine> Machines { get; init; }
    public required IReadOnlyDictionary<string, WorkCalendar> Calendars { get; init; }
    public required SetupTable Setups { get; init; }

    public IEnumerable<Machine> MachinesFor(string process) => Machines.Where(m => m.Process == process);
    public WorkCalendar CalendarOf(Machine m) => Calendars[m.Calendar];

    public static Factory Create(IEnumerable<Item> items, IEnumerable<Machine> machines, IEnumerable<WorkPeriod> periods,
        IEnumerable<CalendarDay> days, IEnumerable<SetupTime> setups)
    {
        var byCode = items.ToDictionary(i => i.Code);
        var dayList = days.ToList();
        return new Factory
        {
            Items = byCode,
            Machines = [.. machines.OrderBy(m => m.Sort)],
            Calendars = periods.GroupBy(p => p.Calendar).ToDictionary(g => g.Key, g => new WorkCalendar(g, dayList)),
            Setups = new SetupTable(setups, byCode),
        };
    }
}
