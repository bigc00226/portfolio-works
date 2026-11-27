namespace Handy.Web.Services;

/// <summary>店の時計：設定 APP_NOW（例 2026-11-12T12:20）があれば、その時刻から進む時計。なければ PC の時計</summary>
public static class AppClock
{
    public static TimeProvider From(string? now) =>
        string.IsNullOrEmpty(now) ? TimeProvider.System : new Shifted(DateTimeOffset.Parse(now) - DateTimeOffset.Now);

    sealed class Shifted(TimeSpan offset) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => System.GetUtcNow() + offset;
    }
}
