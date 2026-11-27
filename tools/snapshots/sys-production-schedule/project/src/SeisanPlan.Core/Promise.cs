namespace SeisanPlan.Core;

/// <summary>納期回答の結果：回答する納期・完了予定・それより早い日を選ばなかった理由</summary>
public sealed record PromiseResult(DateOnly Due, DateTime Completion, IReadOnlyList<string> Notes);

/// <summary>納期回答：引合い（品目・数量）を、いまの注文を遅らせずに納められるいちばん早い日</summary>
public sealed class Promiser(Scheduler scheduler, WorkCalendar calendar)
{
    public PromiseResult Answer(IReadOnlyList<Order> orders, Order inquiry, DateTime from)
    {
        // いま遅れている注文は、回答のせいではないので数えない
        var lateNow = scheduler.Run(orders, from).Late(orders).Select(o => o.No).ToHashSet();
        var notes = new List<string>();
        var first = new Plan(from);
        scheduler.Add(first, inquiry);
        var day = DateOnly.FromDateTime(first.Completion(inquiry.No)!.Value);
        for (var n = 0; n < 120; n++, day = day.AddDays(1))
        {
            if (!calendar.IsWorkday(day)) continue;
            var trial = new Order { No = inquiry.No, ItemCode = inquiry.ItemCode, Qty = inquiry.Qty, Due = day };
            var plan = scheduler.Run([.. orders, trial], from);
            var late = plan.Late([.. orders, trial]).Where(o => !lateNow.Contains(o.No)).Select(o => o.No).ToList();
            if (late.Count == 0) return new(day, plan.Completion(trial.No)!.Value, notes);
            notes.Add($"{day:M/d}：{string.Join("・", late)} が遅れる");
        }
        throw new InvalidOperationException("120 日先まで回答できる日がありません");
    }
}
