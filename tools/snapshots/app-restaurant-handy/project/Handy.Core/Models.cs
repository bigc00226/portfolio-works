namespace Handy.Core;

/// <summary>伝票の出し先：キッチン（料理）とドリンク（バーカウンター）</summary>
public enum Station { Kitchen, Drink }

/// <summary>メニュー：税込の価格・種類（コース / フード / ドリンク / 飲み放題）・出し先</summary>
public class MenuItem
{
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Category { get; set; } = "";
    public int Price { get; set; }
    public Station Station { get; set; }
    public int Sort { get; set; }
}

/// <summary>卓：番号・名前・席数</summary>
public class DiningTable
{
    public int No { get; set; }
    public string Name { get; set; } = "";
    public int Seats { get; set; }
}

/// <summary>伝票（卓ごとに 1 枚）：人数・着席・飲み放題の開始（乾杯）・注文の明細・更新の番号</summary>
public class Check
{
    public int Id { get; set; }
    public int TableNo { get; set; }
    public int Guests { get; set; }
    public DateTime SeatedAt { get; set; }
    public DateTime? DrinksStartedAt { get; set; }
    public bool Closed { get; set; }
    public List<OrderLine> Lines { get; set; } = [];
    public int Version { get; set; }
}

/// <summary>注文の明細：品・数量・税込の単価・注文した時刻・送った端末</summary>
public class OrderLine
{
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Category { get; set; } = "";
    public int Qty { get; set; }
    public int Price { get; set; }
    public Station Station { get; set; }
    public DateTime OrderedAt { get; set; }
    public string Terminal { get; set; } = "";
}

/// <summary>キッチン・ドリンクの伝票（送信 1 回 × 出し先ごと）</summary>
public class Slip
{
    public int Id { get; set; }
    public int TableNo { get; set; }
    public Station Station { get; set; }
    public DateTime PrintedAt { get; set; }
    public string Terminal { get; set; } = "";
    public string Body { get; set; } = "";
}
