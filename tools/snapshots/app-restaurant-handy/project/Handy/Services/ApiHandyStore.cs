using System.Net.Http.Json;
using Handy.Core;
using MenuItem = Handy.Core.MenuItem;   // MAUI にも Microsoft.Maui.Controls.MenuItem がある

namespace Handy.Services;

/// <summary>端末（MAUI アプリ）の店のデータ：店のサーバー（Handy.Web の /api）に問い合わせる</summary>
public sealed class ApiHandyStore(HttpClient http) : IHandyStore
{
    public DateTime Now => DateTime.Now;

    public async Task<IReadOnlyList<DiningTable>> TablesAsync() => await http.GetFromJsonAsync<List<DiningTable>>("api/tables") ?? [];

    public async Task<IReadOnlyList<Check>> OpenChecksAsync() => await http.GetFromJsonAsync<List<Check>>("api/checks") ?? [];

    public async Task<IReadOnlyList<MenuItem>> MenuAsync() => await http.GetFromJsonAsync<List<MenuItem>>("api/menu") ?? [];

    public async Task<Check?> CheckAsync(int tableNo)
    {
        var res = await http.GetAsync($"api/tables/{tableNo}/check");
        return res.StatusCode == System.Net.HttpStatusCode.NoContent ? null : await res.Content.ReadFromJsonAsync<Check>();
    }

    public async Task<Check> SeatAsync(int tableNo, int guests) => await Post<Check>($"api/tables/{tableNo}/seat?guests={guests}", null);

    public async Task<Check> StartDrinksAsync(int tableNo) => await Post<Check>($"api/tables/{tableNo}/drinks", null);

    public async Task<SendResult> SendAsync(Check check, IReadOnlyList<OrderLine> cart, string terminal) =>
        await Post<SendResult>("api/send", new SendRequest(check, [.. cart], terminal));

    public async Task<IReadOnlyList<Slip>> SlipsAsync(int tableNo) => await http.GetFromJsonAsync<List<Slip>>($"api/tables/{tableNo}/slips") ?? [];

    async Task<T> Post<T>(string url, object? body)
    {
        var res = await http.PostAsJsonAsync(url, body);
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<T>())!;
    }
}
