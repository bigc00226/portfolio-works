using Handy.Core;
using Handy.Web.Data;
using Handy.Web.Services;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Handy.Tests;

/// <summary>2 台の端末が同じ卓の伝票を開き、それぞれ注文を送る（DB は SQLite、端末ごとに別の DbContext）</summary>
public sealed class TwoTerminalsTests : IDisposable
{
    readonly SqliteConnection conn = new("Data Source=:memory:");
    readonly DbHandyStore store;

    public TwoTerminalsTests()
    {
        conn.Open();
        var options = new DbContextOptionsBuilder<HandyDb>().UseSqlite(conn).Options;
        using (var db = new HandyDb(options))
        {
            db.Database.EnsureCreated();
            db.Checks.Add(new Check { TableNo = 3, Guests = 3, SeatedAt = new(2026, 11, 12, 12, 10, 0), Lines = [Line("生ビール", 3), Line("唐揚げ", 1)] });
            db.SaveChanges();
        }
        store = new DbHandyStore(new Factory(options), TimeProvider.System);
    }

    [Fact]
    public async Task 二台の端末が同じ卓に送っても注文が消えない()
    {
        var a = (await store.CheckAsync(3))!;   // 端末 1 が卓 3 を開く
        var b = (await store.CheckAsync(3))!;   // 端末 2 も同じ卓を開く
        await store.SendAsync(a, [Line("ハイボール", 2)], "端末 1");
        await store.SendAsync(b, [Line("枝豆", 1)], "端末 2");

        var now = (await store.CheckAsync(3))!;
        Assert.Equal(["生ビール", "唐揚げ", "ハイボール", "枝豆"], now.Lines.Select(l => l.Name));
    }

    static OrderLine Line(string name, int qty) => new() { Code = name, Name = name, Qty = qty, Price = 500 };

    sealed class Factory(DbContextOptions<HandyDb> options) : IDbContextFactory<HandyDb>
    {
        public HandyDb CreateDbContext() => new(options);
    }

    public void Dispose() => conn.Dispose();
}
