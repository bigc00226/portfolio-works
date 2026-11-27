namespace Handy.Core;

/// <summary>端末の画面が使う店のデータ（Web アプリは DB、MAUI アプリは店のサーバーの API）</summary>
public interface IHandyStore
{
    Task<IReadOnlyList<DiningTable>> TablesAsync();
    Task<IReadOnlyList<Check>> OpenChecksAsync();
    Task<IReadOnlyList<MenuItem>> MenuAsync();
    Task<Check?> CheckAsync(int tableNo);
    Task<Check> SeatAsync(int tableNo, int guests);
    Task<Check> StartDrinksAsync(int tableNo);

    /// <summary>注文を送る：伝票に足し、キッチン・ドリンクの伝票を出す。Retried = ほかの端末の送信と重なって読み直した</summary>
    Task<SendResult> SendAsync(Check check, IReadOnlyList<OrderLine> cart, string terminal);

    Task<IReadOnlyList<Slip>> SlipsAsync(int tableNo);

    /// <summary>いまの時刻（店の時計）</summary>
    DateTime Now { get; }
}

public sealed record SendResult(Check Check, IReadOnlyList<Slip> Slips, bool Retried);

/// <summary>端末から店のサーバーへ送る注文（API）</summary>
public sealed record SendRequest(Check Check, List<OrderLine> Cart, string Terminal);
