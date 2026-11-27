using Handy.Core;
using Handy.Web.Data;
using Microsoft.EntityFrameworkCore;

namespace Handy.Web.Services;

/// <summary>店のデータ（SQLite・EF Core）。Web アプリの画面と、端末（MAUI アプリ）向けの API が使う</summary>
public sealed class DbHandyStore(IDbContextFactory<HandyDb> dbs, TimeProvider clock) : IHandyStore
{
    public DateTime Now => clock.GetLocalNow().DateTime;

    public async Task<IReadOnlyList<DiningTable>> TablesAsync()
    {
        await using var db = await dbs.CreateDbContextAsync();
        return await db.Tables.AsNoTracking().OrderBy(t => t.No).ToListAsync();
    }

    public async Task<IReadOnlyList<Check>> OpenChecksAsync()
    {
        await using var db = await dbs.CreateDbContextAsync();
        return await db.Checks.AsNoTracking().Where(c => !c.Closed).ToListAsync();
    }

    public async Task<IReadOnlyList<MenuItem>> MenuAsync()
    {
        await using var db = await dbs.CreateDbContextAsync();
        return await db.Menu.AsNoTracking().OrderBy(m => m.Sort).ToListAsync();
    }

    public async Task<Check?> CheckAsync(int tableNo)
    {
        await using var db = await dbs.CreateDbContextAsync();
        return await db.Checks.AsNoTracking().SingleOrDefaultAsync(c => c.TableNo == tableNo && !c.Closed);
    }

    public async Task<Check> SeatAsync(int tableNo, int guests)
    {
        await using var db = await dbs.CreateDbContextAsync();
        var check = new Check { TableNo = tableNo, Guests = guests, SeatedAt = Now };
        db.Checks.Add(check);
        await db.SaveChangesAsync();
        return check;
    }

    public async Task<Check> StartDrinksAsync(int tableNo)
    {
        await using var db = await dbs.CreateDbContextAsync();
        var check = await db.Checks.SingleAsync(c => c.TableNo == tableNo && !c.Closed);
        check.DrinksStartedAt = Now;
        check.Version++;
        await db.SaveChangesAsync();
        return check;
    }

    public async Task<SendResult> SendAsync(Check check, IReadOnlyList<OrderLine> cart, string terminal)
    {
        await using var db = await dbs.CreateDbContextAsync();
        var now = Now;
        foreach (var l in cart) { l.OrderedAt = now; l.Terminal = terminal; }
        db.Checks.Attach(check);   // 端末で開いていた伝票に、送る注文を足す
        check.Lines.AddRange(cart);
        check.Version++;
        db.Slips.AddRange(Slips.For(check.TableNo, cart, terminal, now));
        try
        {
            await db.SaveChangesAsync();
            return new(check, await SlipsOf(db, check.TableNo, now), false);
        }
        catch (DbUpdateConcurrencyException)
        {
            // ほかの端末が先に送っていた（Version が変わっている）：伝票を読み直して、この端末の注文だけ足し直す
            db.ChangeTracker.Clear();
            var current = await db.Checks.SingleAsync(c => c.Id == check.Id);
            current.Lines.AddRange(cart);
            current.Version++;
            db.Slips.AddRange(Slips.For(check.TableNo, cart, terminal, now));
            await db.SaveChangesAsync();
            return new(current, await SlipsOf(db, check.TableNo, now), true);
        }
    }

    public async Task<IReadOnlyList<Slip>> SlipsAsync(int tableNo)
    {
        await using var db = await dbs.CreateDbContextAsync();
        return await db.Slips.AsNoTracking().Where(s => s.TableNo == tableNo).OrderByDescending(s => s.Id).ToListAsync();
    }

    static async Task<IReadOnlyList<Slip>> SlipsOf(HandyDb db, int tableNo, DateTime at) =>
        await db.Slips.AsNoTracking().Where(s => s.TableNo == tableNo && s.PrintedAt == at).ToListAsync();
}
