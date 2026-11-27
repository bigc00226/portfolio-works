"""合成データ：サンプル総合病院 4 階東病棟（架空）の 12 月の勤務表の入力

data/staff.csv          看護師 30 人（ID・区分・夜勤の回数の下限と上限・新人の指導担当）
data/last_month.csv     11 月の最後の 5 日の勤務（確定した 11 月の勤務表から）
data/requests.csv       12 月の希望休（できれば休み）と指定休（必ず休み）：11/5 の締め切りの時点
data/requests_1108.csv  11/8 に指定休が 3 件追加された版
人もデータもすべて架空。乱数の種は固定（何度作っても同じ）
"""
import csv
import random
from pathlib import Path

OUT = Path("data")
rng = random.Random(20261109)
POPULAR = [24, 25, 24, 25, 31, 30, 19, 26, 20]  # 希望が集まる日（クリスマス・年末・週末）


def staff():
    rows = []
    for i in range(1, 31):
        if i <= 9:
            role, nights, preceptor = "リーダー", (0, 5), ""
        elif i <= 24:
            role, nights, preceptor = "一般", (0, 5), ""
        elif i <= 28:
            role, nights, preceptor = "新人", (2, 3), f"N{13 + 3 * (i - 25):02d}"
        else:
            role, nights, preceptor = "日勤のみ", (0, 0), ""
        rows.append({"id": f"N{i:02d}", "role": role, "night_min": nights[0], "night_max": nights[1], "preceptor": preceptor})
    return rows


def last_month(rows, days=5):
    """11/26〜11/30：毎晩 3 人（リーダー 1 人・新人は 1 人まで）が夜勤 → 明け → 休み、ほかは日勤か休み"""
    seq = {r["id"]: [""] * days for r in rows}
    leaders = [r["id"] for r in rows if r["role"] == "リーダー"]
    others = [r["id"] for r in rows if r["role"] in ("一般", "新人")]
    new = {r["id"] for r in rows if r["role"] == "新人"}
    for t in range(days):
        free = lambda ids: [i for i in ids if seq[i][t] == ""]
        team = rng.sample(free(others), 2)
        while len(new & set(team)) > 1:
            team = rng.sample(free(others), 2)
        for i in rng.sample(free(leaders), 1) + team:
            for k, s in enumerate("夜明休"):
                if t + k < days:
                    seq[i][t + k] = s
    for s in seq.values():
        for t in range(days):
            if s[t] == "":
                s[t] = "休" if rng.random() < 0.25 else "日"
    return seq


def requests(rows):
    req = {}
    for r in rows:
        days = set()
        for _ in range(rng.randint(2, 4)):
            days.add(rng.choice(POPULAR) if rng.random() < 0.5 else rng.randint(1, 31))
        for d in days:
            req[r["id"], d] = "希望"
    # 指定休（必ず休み）：研修・学会・通院など
    for sid, d in [("N12", 4), ("N17", 10), ("N21", 15), ("N26", 17), ("N14", 22), ("N29", 8), ("N04", 12)]:
        req[sid, d] = "指定"
    # 年末の指定休（帰省）：リーダー 4 人
    for sid in ("N01", "N03", "N06", "N09"):
        req[sid, 31] = "指定"
    return req


def write(path, header, rows):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)


def main():
    OUT.mkdir(exist_ok=True)
    rows = staff()
    write(OUT / "staff.csv", ["id", "role", "night_min", "night_max", "preceptor"], [r.values() for r in rows])
    seq = last_month(rows)
    write(OUT / "last_month.csv", ["id", *[f"2026-11-{d}" for d in range(26, 31)]], [[i, *s] for i, s in seq.items()])
    req = requests(rows)
    late = dict(req) | {("N02", 31): "指定", ("N05", 31): "指定", ("N08", 31): "指定"}  # 11/8 の追加
    for name, r in [("requests.csv", req), ("requests_1108.csv", late)]:
        write(OUT / name, ["id", "date", "kind"], [[i, f"2026-12-{d:02d}", k] for (i, d), k in sorted(r.items())])
    kinds = list(req.values())
    print(f"看護師 {len(rows)} 人（" + "・".join(f"{x} {sum(r['role'] == x for r in rows)}" for x in ("リーダー", "一般", "新人", "日勤のみ")) + "）")
    print(f"11 月の最後の 5 日：夜勤 {sum(s.count('夜') for s in seq.values())} 回・11/30 の夜勤 {sum(s[-1] == '夜' for s in seq.values())} 人")
    print(f"12 月の希望休 {kinds.count('希望')} 件・指定休 {kinds.count('指定')} 件（11/8 の版は指定休 {list(late.values()).count('指定')} 件）")
    top = sorted({d for _, d in req}, key=lambda d: -sum(1 for (_, x), k in req.items() if x == d and k == "希望"))[:4]
    print("希望が多い日：" + "・".join(f"12/{d}（{sum(1 for (_, x), k in req.items() if x == d and k == '希望')} 人）" for d in top))
    for p in sorted(OUT.glob("*.csv")):
        print(f"  {p.as_posix():24} {sum(1 for _ in open(p, encoding='utf-8')) - 1:>4} 行")


if __name__ == "__main__":
    main()
