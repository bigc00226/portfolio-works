namespace SeisanPlan.Web.Services;

/// <summary>計画の「いま」：設定 APP_NOW（例 2026-11-06T07:00）があればその時刻、なければ PC の時計</summary>
public static class AppClock
{
    public static TimeProvider From(string? now) =>
        string.IsNullOrEmpty(now) ? TimeProvider.System : new Fixed(DateTimeOffset.Parse(now));

    sealed class Fixed(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now.ToUniversalTime();
    }
}
