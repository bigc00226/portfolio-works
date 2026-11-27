"""ローリング・オリジンの検証：各月の 1 日より前のデータだけで学習し、その月の 30 分ごとの入電数を予測する（6 回）

python -m forecast.backtest
"""
import json
from pathlib import Path

import pandas as pd

from . import data, model

CUTOFFS = pd.date_range("2026-05-01", "2026-10-01", freq="MS")
OUT = Path("reports") / "backtest.json"


def wape(f, a):
    """WAPE ＝ 誤差の絶対値の合計 ÷ 実際の合計"""
    return float((f - a).abs().sum() / a.sum())


def run():
    df = data.load()
    parts = []
    for c in CUTOFFS:
        train, test = df[df.ds < c], df[(df.ds >= c) & (df.ds < c + pd.offsets.MonthBegin(1))]
        m = model.fit(data.daily(train))
        days = pd.date_range(c, test.ds.max().normalize(), freq="D")
        fc = model.spread(model.predict(m, days), model.shares(train))
        parts.append(test.merge(fc, on="ds").assign(fold=f"{c:%Y-%m}"))
    r = pd.concat(parts, ignore_index=True)
    return r.assign(day=r.ds.dt.normalize(), slot=r.ds.dt.strftime("%H:%M"))


def summary(r):
    jp = data.jp_holidays([2026])
    d = r.groupby(["fold", "day"])[["calls", "forecast"]].sum().reset_index()
    d["err"] = (d.forecast - d.calls) / d.calls
    wk = r[r.day.map(lambda x: not data.is_off(x, jp))].groupby("slot")[["calls", "forecast"]].sum()
    return {
        "folds": [{"month": f, "daily": wape(d[d.fold == f].forecast, d[d.fold == f].calls), "slot": wape(g.forecast, g.calls)} for f, g in r.groupby("fold")],
        "daily": wape(d.forecast, d.calls),
        "slot": wape(r.forecast, r.calls),
        "worst": [{"day": f"{w.day:%Y-%m-%d}", "name": data.day_name(w.day, jp), "forecast": w.forecast, "calls": int(w.calls), "err": w.err}
                  for w in d.reindex(d.err.abs().sort_values(ascending=False).index).head(5).itertuples()],
        "bias": ((wk.forecast - wk.calls) / wk.calls).round(4).to_dict(),  # 平日の 30 分ごとのずれ
        "slot_wape": {s: wape(g.forecast, g.calls) for s, g in r.groupby("slot")},
    }


def main():
    s = summary(run())
    print(f"ローリング・オリジンの検証：{CUTOFFS[0]:%Y-%m}〜{CUTOFFS[-1]:%Y-%m} の {len(CUTOFFS)} 回（その月の 1 日より前のデータで学習 → 1 か月を予測）")
    print("  月        日の WAPE   30 分の WAPE")
    for f in s["folds"]:
        print(f"  {f['month']}    {f['daily']:6.1%}      {f['slot']:6.1%}")
    print(f"  全体       {s['daily']:6.1%}      {s['slot']:6.1%}")
    print("誤差の大きい日（日の入電数）")
    for w in s["worst"]:
        d = pd.Timestamp(w["day"])
        print(f"  {d:%m/%d}（{data.WEEK[d.day_of_week]}）{w['name'] or '　':　<6} 予測 {w['forecast']:6,.0f}  実際 {w['calls']:6,}  {w['err']:+.0%}")
    print("平日の 30 分ごとのずれ（予測 − 実際）÷ 実際")
    b = list(s["bias"].items())
    for i in range(0, len(b), 8):
        print("  " + "  ".join(f"{k} {v:+4.0%}" for k, v in b[i:i + 8]))
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(s, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"保存：{OUT.as_posix()}")


if __name__ == "__main__":
    main()
