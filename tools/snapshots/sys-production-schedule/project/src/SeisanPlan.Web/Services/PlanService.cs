using Microsoft.EntityFrameworkCore;
using SeisanPlan.Core;
using SeisanPlan.Web.Data;

namespace SeisanPlan.Web.Services;

/// <summary>DB の基準情報と注文から計画を立てる・納期を回答する・受注を記録する</summary>
public sealed class PlanService(IDbContextFactory<PlanDb> dbs, TimeProvider clock)
{
    /// <summary>計画の起点（いま）</summary>
    public DateTime Now => clock.GetLocalNow().DateTime;

    public async Task<PlanView> PlanAsync()
    {
        await using var db = await dbs.CreateDbContextAsync();
        var factory = await LoadFactory(db);
        var orders = await db.Orders.AsNoTracking().OrderBy(o => o.Due).ThenBy(o => o.No).ToListAsync();
        return new PlanView(factory, orders, new Scheduler(factory).Run(orders, Now));
    }

    public async Task<IReadOnlyList<Item>> ItemsAsync()
    {
        await using var db = await dbs.CreateDbContextAsync();
        return await db.Items.AsNoTracking().OrderBy(i => i.Code).ToListAsync();
    }

    /// <summary>納期回答（計画はまだ変えない）</summary>
    public async Task<PromiseResult> PromiseAsync(Order inquiry)
    {
        await using var db = await dbs.CreateDbContextAsync();
        var factory = await LoadFactory(db);
        var orders = await db.Orders.AsNoTracking().ToListAsync();
        return new Promiser(new Scheduler(factory), factory.Calendars["日勤"]).Answer(orders, inquiry, Now);
    }

    /// <summary>次の注文番号（SO-年月-連番）</summary>
    public async Task<string> NextNoAsync()
    {
        await using var db = await dbs.CreateDbContextAsync();
        var prefix = $"SO-{Now:yyMM}-";
        var last = await db.Orders.Where(o => o.No.StartsWith(prefix)).MaxAsync(o => (string?)o.No);
        return prefix + ((last is null ? 0 : int.Parse(last[prefix.Length..])) + 1).ToString("000");
    }

    public async Task AcceptAsync(Order order)
    {
        await using var db = await dbs.CreateDbContextAsync();
        order.Received = DateOnly.FromDateTime(Now);
        db.Orders.Add(order);
        await db.SaveChangesAsync();
    }

    public async Task CancelAsync(string no)
    {
        await using var db = await dbs.CreateDbContextAsync();
        await db.Orders.Where(o => o.No == no).ExecuteDeleteAsync();
    }

    static async Task<Factory> LoadFactory(PlanDb db) => Factory.Create(
        await db.Items.Include(i => i.Routing).AsNoTracking().ToListAsync(),
        await db.Machines.AsNoTracking().ToListAsync(),
        await db.WorkPeriods.AsNoTracking().ToListAsync(),
        await db.CalendarDays.AsNoTracking().ToListAsync(),
        await db.SetupTimes.AsNoTracking().ToListAsync());
}

/// <summary>画面に出す計画：遅れ・段取りの合計・設備の日ごとの負荷</summary>
public sealed class PlanView(Factory factory, List<Order> orders, Plan plan)
{
    public Factory Factory => factory;
    public List<Order> Orders => orders;
    public Plan Plan => plan;
    public HashSet<string> Late { get; } = [.. plan.Late(orders).Select(o => o.No)];
    public TimeSpan TotalSetup => TimeSpan.FromMinutes(plan.Bookings.Sum(b => b.SetupMinutes));

    public Dictionary<string, Dictionary<DateOnly, TimeSpan>> Load { get; } =
        factory.Machines.ToDictionary(m => m.Code, m => plan.Load(m.Code, factory.CalendarOf(m)));

    /// <summary>計画の起点から n 日分の稼働日（skip 日目から）</summary>
    public List<DateOnly> WorkDays(int skip, int n)
    {
        var cal = factory.Calendars["日勤"];
        var days = new List<DateOnly>();
        for (var d = DateOnly.FromDateTime(plan.From); days.Count < skip + n; d = d.AddDays(1))
            if (cal.IsWorkday(d)) days.Add(d);
        return days[skip..];
    }
}
