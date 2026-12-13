using Handy.Core;
using Microsoft.EntityFrameworkCore;

namespace Handy.Web.Data;

/// <summary>店の DB（SQLite）：メニュー・卓・伝票（明細は伝票の JSON 列）・キッチンとドリンクの伝票</summary>
public class HandyDb(DbContextOptions<HandyDb> options) : DbContext(options)
{
    public DbSet<MenuItem> Menu => Set<MenuItem>();
    public DbSet<DiningTable> Tables => Set<DiningTable>();
    public DbSet<Check> Checks => Set<Check>();
    public DbSet<Slip> Slips => Set<Slip>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<MenuItem>().HasKey(m => m.Code);
        b.Entity<DiningTable>().HasKey(t => t.No);
        b.Entity<DiningTable>().Property(t => t.No).ValueGeneratedNever();
        b.Entity<Check>().OwnsMany(c => c.Lines, l => l.ToJson());
        b.Entity<Check>().Property(c => c.Version).IsConcurrencyToken();
        b.Entity<Check>().HasIndex(c => c.TableNo);
        b.Entity<Slip>().HasIndex(s => s.TableNo);
    }
}
