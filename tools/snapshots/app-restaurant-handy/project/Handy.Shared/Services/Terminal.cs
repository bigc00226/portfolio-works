namespace Handy.Shared.Services;

/// <summary>この端末の名前（伝票と明細に残す）。Web では ?t=2 で「端末 2」</summary>
public sealed class Terminal
{
    public string Name { get; set; } = "端末 1";
}
