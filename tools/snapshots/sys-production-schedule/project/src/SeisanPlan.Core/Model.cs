namespace SeisanPlan.Core;

/// <summary>品目：材質（段取りのグループ）と工程の順番</summary>
public class Item
{
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Material { get; set; } = "";
    public List<RoutingStep> Routing { get; set; } = [];
}

/// <summary>工程：順番・工程名・1 個あたりの加工時間（分）</summary>
public class RoutingStep
{
    public int Id { get; set; }
    public string ItemCode { get; set; } = "";
    public int Seq { get; set; }
    public string Process { get; set; } = "";
    public double MinutesPerPiece { get; set; }
}

/// <summary>設備：受け持つ工程と稼働カレンダー</summary>
public class Machine
{
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Process { get; set; } = "";
    public string Calendar { get; set; } = "";
    public int Sort { get; set; }
}

/// <summary>稼働カレンダーの 1 日の稼働時間帯（休憩はその間）</summary>
public class WorkPeriod
{
    public int Id { get; set; }
    public string Calendar { get; set; } = "";
    public TimeOnly Start { get; set; }
    public TimeOnly End { get; set; }
}

/// <summary>会社カレンダー：休日（祝日など）と、土曜の出勤日（Workday = true）</summary>
public class CalendarDay
{
    public DateOnly Date { get; set; }
    public string Name { get; set; } = "";
    public bool Workday { get; set; }
}

/// <summary>段取り時間（分）：直前の品目と同じ・材質が同じ・材質が変わる</summary>
public class SetupTime
{
    public string Process { get; set; } = "";
    public int SameItem { get; set; }
    public int SameMaterial { get; set; }
    public int Change { get; set; }
}

/// <summary>注文（製造の指示）：品目・数量・納期</summary>
public class Order
{
    public string No { get; set; } = "";
    public string ItemCode { get; set; } = "";
    public int Qty { get; set; }
    public DateOnly Due { get; set; }
    public DateOnly Received { get; set; }
}
