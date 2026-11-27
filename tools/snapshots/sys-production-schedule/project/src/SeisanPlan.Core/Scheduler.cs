namespace SeisanPlan.Core;

/// <summary>
/// 前詰めの有限能力スケジューリング：納期の早い注文から、工程の順に、いちばん早く終わる設備へ割り付ける。
/// 設備は 1 度に 1 つの作業だけ。段取りはその設備で直前に加工した品目で決まる。
/// </summary>
public sealed class Scheduler(Factory factory)
{
    public Plan Run(IEnumerable<Order> orders, DateTime from)
    {
        var plan = new Plan(from);
        foreach (var o in orders.OrderBy(o => o.Due).ThenBy(o => o.No))
            Add(plan, o);
        return plan;
    }

    /// <summary>注文の工程を順に割り付ける（前の工程が終わってから次の工程）</summary>
    public void Add(Plan plan, Order order)
    {
        var ready = plan.From;
        foreach (var step in factory.Items[order.ItemCode].Routing.OrderBy(s => s.Seq))
        {
            var b = factory.MachinesFor(step.Process)
                .Select(m => Try(plan, m, order, step, ready))
                .MinBy(b => b.End)!;
            plan.Add(b);
            ready = b.End;
        }
    }

    /// <summary>設備 m で始めた場合の段取り・加工の時刻（予定にはまだ入れない）</summary>
    Booking Try(Plan plan, Machine m, Order order, RoutingStep step, DateTime ready)
    {
        var cal = factory.CalendarOf(m);
        var (free, last) = plan.State(m.Code);
        var setup = factory.Setups.Of(step.Process, last, order.ItemCode);
        var setupStart = cal.NextWorking(free > ready ? free : ready);
        var start = cal.AddWork(setupStart, setup);
        var end = cal.AddWork(start, TimeSpan.FromMinutes(step.MinutesPerPiece * order.Qty));
        return new Booking(order.No, order.ItemCode, step.Seq, step.Process, m.Code, setupStart, start, end, (int)setup.TotalMinutes);
    }
}
