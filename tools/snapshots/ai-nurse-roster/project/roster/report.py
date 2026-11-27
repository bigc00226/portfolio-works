"""勤務表の集計（ターミナルと画面で同じ数字を使う）"""
from collections import Counter

from . import rules as R


def stats(p, roster):
    month = range(len(p.days))
    regular = [n.id for n in p.nurses if n.role in ("リーダー", "一般")]
    nights = {n.id: roster[n.id].count("夜") for n in p.nurses}
    weekend = {n.id: sum(roster[n.id][t] in "日夜" for t in month if p.holiday(t)) for n in p.nurses}
    new_nights = [(n.id, t) for n in p.nurses if n.preceptor for t in month if roster[n.id][t] == "夜"]
    day = [sum(r[t] == "日" for r in roster.values()) for t in month]
    return {
        "nights": nights,
        "weekend": weekend,
        "missed": sorted(((i, t) for i, t in p.wishes if roster[i][t] != "休"), key=lambda x: (x[1], x[0])),
        "night_count": Counter(nights[i] for i in regular),
        "night_range": (min(nights[i] for i in regular), max(nights[i] for i in regular)),
        "weekend_range": (min(weekend.values()), max(weekend.values())),
        "new_nights": len(new_nights),
        "alone": [(i, t) for i, t in new_nights if roster[p.nurse(i).preceptor][t] != "夜"],
        "day": day,
        "day_weekday": [day[t] for t in month if not p.holiday(t)],
        "day_holiday": [day[t] for t in month if p.holiday(t)],
    }


def rng(r):
    return f"全員 {r[0]}" if r[0] == r[1] else f"{r[0]}〜{r[1]}"


def short(p, t):
    return p.label(t).split("（")[0]


def lines(p, res):
    head = f"状態 {res['status']}（{res['seconds']} 秒・変数 {res['vars']:,}・制約 {res['constraints']:,}）"
    if "roster" not in res:
        out = [head]
        if res.get("why"):
            out.append(f"解けない理由：次の {len(res['why'])} 件の条件は同時には満たせません")
            out += [f"  ・{w}" for w in res["why"]]
        return out
    head += f"  目的関数 {res['objective']}（下限 {res['bound']}）" if "objective" in res else "  目的関数なし"
    s = stats(p, res["roster"])
    missed = "・".join(f"{short(p, t)} {i}" for i, t in s["missed"][:5]) + (" …" if len(s["missed"]) > 5 else "")
    nc = "  ".join(f"{k} 回 {v} 人" for k, v in sorted(s["night_count"].items()))
    alone = len(s["alone"])
    return [
        head,
        f"希望休　　　{len(p.wishes) - len(s['missed'])} / {len(p.wishes)} 件" + (f"（通らなかった {len(s['missed'])} 件：{missed}）" if s["missed"] else ""),
        f"夜勤の回数　{rng(s['night_range'])} 回（リーダー・一般 24 人：{nc}）",
        f"土日・年末　{rng(s['weekend_range'])} 日（30 人の勤務の日数）",
        f"新人の夜勤　{s['new_nights']} 回" + (f"（指導担当がいない夜 {alone} 回）" if alone else "（すべて指導担当と同じ夜）"),
        f"日勤の人数　平日 {min(s['day_weekday'])}〜{max(s['day_weekday'])} 人（{R.DAY_WEEKDAY} 人以上）"
        f"  土日・年末 {min(s['day_holiday'])}〜{max(s['day_holiday'])} 人（{R.DAY_HOLIDAY[0]}〜{R.DAY_HOLIDAY[1]} 人）",
    ]
