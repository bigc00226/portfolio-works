"""11 月の人員計画：全期間で学習 → 11 月の日ごとの予測 → 30 分ごと → アーラン C → 離席を足してシフトの人数

python -m forecast.plan
"""
import json
import math
from pathlib import Path

import pandas as pd

from . import data, erlang, model

AHT = 330          # 平均処理時間（秒）：通話 ＋ 後処理
SL, TARGET = 0.8, 20
SHRINKAGE = 0.30   # 休憩・研修・欠勤などで電話に出られない割合
SHIFTS = {"早番": "09:00〜18:00", "朝パート": "09:00〜13:00", "中番": "11:00〜20:00", "遅番": "12:00〜21:00"}
MONTH = pd.date_range("2026-11-01", "2026-11-30", freq="D")
OUT = Path("out") / "plan_2026-11.json"


def staff(agents):
    """電話に出る人数 → 離席を見込んだシフトの人数"""
    return math.ceil(agents / (1 - SHRINKAGE))


def shifts(need):
    """30 分ごとの必要人数（24 コマ）を満たすシフトの人数（遅い時間から順に埋め、朝の山は朝パートで）"""
    late = max(need[22:24])                                   # 20:00〜21:00 は遅番だけ
    mid = max(0, max(need[18:22]) - late)                     # 18:00〜20:00 は中番 ＋ 遅番
    early = max(0, max(need[8:18]) - mid - late)              # 13:00〜18:00 は早番 ＋ 中番 ＋ 遅番
    part = max(0, max(need[0:4]) - early, max(need[4:6]) - early - mid, max(need[6:8]) - early - mid - late)
    return {"早番": early, "朝パート": part, "中番": mid, "遅番": late}


def plan():
    df = data.load()
    m = model.fit(data.daily(df))
    fd = model.predict(m, MONTH)
    fi = model.spread(fd, model.shares(df))
    fi["erlang"] = fi.forecast.map(lambda c: erlang.traffic(c, AHT))
    fi["agents"] = fi.forecast.map(lambda c: erlang.agents(c, AHT, SL, TARGET))
    fi["staff"] = fi.agents.map(staff)
    jp = data.jp_holidays([2026])
    days = []
    for d, g in fi.groupby(fi.ds.dt.normalize()):
        days.append({
            "day": f"{d:%Y-%m-%d}", "name": data.day_name(d, jp), "off": bool(data.is_off(d, jp)),
            "calls": round(float(g.forecast.sum())), "peak": int(g.agents.max()),
            "slots": [{"slot": f"{t:%H:%M}", "calls": round(float(c), 1), "erlang": round(float(e), 2), "agents": int(a), "staff": int(s)}
                      for t, c, e, a, s in zip(g.ds, g.forecast, g.erlang, g.agents, g.staff)],
            "shifts": shifts(list(g.staff)),
        })
    return {"aht": AHT, "sl": SL, "target": TARGET, "shrinkage": SHRINKAGE, "shift_hours": SHIFTS, "days": days}


def main():
    p = plan()
    days = p["days"]
    total = sum(d["calls"] for d in days)
    top = max(days, key=lambda d: d["calls"])
    print(f"11 月の予測：合計 {total:,} 件（1 日 {min(d['calls'] for d in days):,}〜{max(d['calls'] for d in days):,} 件、いちばん多いのは {top['day'][5:]} の {top['calls']:,} 件）")
    print(f"アーラン C：平均処理時間 {AHT} 秒・{TARGET} 秒以内に {SL:.0%}・離席 {SHRINKAGE:.0%}")
    d = next(x for x in days if x["day"] == "2026-11-02")
    print(f"11/02（月）の 30 分ごと     入電    呼量    電話に出る人数  シフトの人数")
    for s in d["slots"]:
        print(f"  {s['slot']}               {s['calls']:5.1f}  {s['erlang']:6.2f}   {s['agents']:>6} 人      {s['staff']:>6} 人")
    print("シフト（11/02）：" + "・".join(f"{k} {v} 人" for k, v in d["shifts"].items()) + f"（計 {sum(d['shifts'].values())} 人）")
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(p, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"保存：{OUT.as_posix()}")


if __name__ == "__main__":
    main()
