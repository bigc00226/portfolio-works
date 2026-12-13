using Microsoft.EntityFrameworkCore;
using SeisanPlan.Core;

namespace SeisanPlan.Web.Data;

/// <summary>生産計画の DB（SQLite）：基準情報（品目・工程・設備・カレンダー・段取り）と注文</summary>
public class PlanDb(DbContextOptions<PlanDb> options) : DbContext(options)
{
    public DbSet<Item> Items => Set<Item>();
    public DbSet<RoutingStep> RoutingSteps => Set<RoutingStep>();
    public DbSet<Machine> Machines => Set<Machine>();
    public DbSet<WorkPeriod> WorkPeriods => Set<WorkPeriod>();
    public DbSet<CalendarDay> CalendarDays => Set<CalendarDay>();
    public DbSet<SetupTime> SetupTimes => Set<SetupTime>();
    public DbSet<Order> Orders => Set<Order>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Item>().HasKey(i => i.Code);
        b.Entity<Item>().HasMany(i => i.Routing).WithOne().HasForeignKey(r => r.ItemCode);
        b.Entity<RoutingStep>().HasIndex(r => new { r.ItemCode, r.Seq }).IsUnique();
        b.Entity<Machine>().HasKey(m => m.Code);
        b.Entity<WorkPeriod>().HasIndex(p => new { p.Calendar, p.Start }).IsUnique();
        b.Entity<CalendarDay>().HasKey(d => d.Date);
        b.Entity<SetupTime>().HasKey(s => s.Process);
        b.Entity<Order>().HasKey(o => o.No);
        b.Entity<Order>().HasOne<Item>().WithMany().HasForeignKey(o => o.ItemCode);
    }
}
