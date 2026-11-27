"""勤務表のチェック：モデルとは別のコードで、できた勤務表がルールどおりかを 1 つずつ確かめる

python -m roster.check out/roster_2026-12.json
"""
import json
import os
import sys

from . import data
from . import rules as R

NAME = {"日": "日勤", "夜": "夜勤", "明": "明け", "休": "休み"}


def violations(p, roster):
    out = []
    H = len(next(iter(p.last.values())))
    for n in p.nurses:
        seq = p.last[n.id] + roster[n.id]  # 11 月の最後の 5 日から続けて見る
        run = 0
        for k, cur in enumerate(seq):
            t = k - H
            run = 0 if cur == "休" else run + 1
            if t < 0:
                continue
            prev = seq[k - 1]
            if prev == "夜" and cur != "明":
                out.append(f"{n.id} {p.label(t)} {NAME[cur]}：前日が夜勤なので明けのはず")
            if prev == "明" and cur != "休":
                out.append(f"{n.id} {p.label(t)} {NAME[cur]}：前日が明けなので休みのはず")
            if cur == "明" and prev != "夜":
                out.append(f"{n.id} {p.label(t)} 明け：前日が夜勤ではない")
            if run == R.MAX_RUN + 1:
                out.append(f"{n.id} {p.label(t - R.MAX_RUN)}〜{p.label(t)} {run} 日連続の勤務（{R.MAX_RUN} 日まで）")
        if not n.night_min <= roster[n.id].count("夜") <= n.night_max:
            out.append(f"{n.id} 夜勤 {roster[n.id].count('夜')} 回（{n.night_min}〜{n.night_max} 回）")
        if roster[n.id].count("休") != p.offs:
            out.append(f"{n.id} 公休 {roster[n.id].count('休')} 日（{p.offs} 日のはず）")
    for i, t in sorted(p.fixed):
        if roster[i][t] != "休":
            out.append(f"{i} {p.label(t)} {NAME[roster[i][t]]}：指定休なのに勤務")
    for t in range(len(p.days)):
        on = {k: [n for n in p.nurses if roster[n.id][t] == k] for k in "日夜"}
        lo, hi = R.DAY_HOLIDAY if p.holiday(t) else (R.DAY_WEEKDAY, len(p.nurses))
        if not lo <= len(on["日"]) <= hi:
            out.append(f"{p.label(t)} 日勤 {len(on['日'])} 人（{lo}〜{hi} 人）")
        if len(on["夜"]) != R.NIGHT:
            out.append(f"{p.label(t)} 夜勤 {len(on['夜'])} 人（{R.NIGHT} 人）")
        for k in "日夜":
            if not any(n.leader for n in on[k]):
                out.append(f"{p.label(t)} {NAME[k]}にリーダーがいない")
        if sum(n.role == "新人" for n in on["夜"]) > 1:
            out.append(f"{p.label(t)} 夜勤に新人が 2 人以上")
    return out


def main():
    color = sys.stdout.isatty() or os.environ.get("FORCE_COLOR")
    red, green, end = ("\x1b[31m", "\x1b[32m", "\x1b[0m") if color else ("", "", "")
    path = sys.argv[1] if len(sys.argv) > 1 else "out/roster_2026-12.json"
    with open(path, encoding="utf-8") as f:
        res = json.load(f)
    p = data.load(res["source"])
    print(f"チェック：{path}（{res['source']}・{len(p.nurses)} 人 × {len(p.days)} 日、11 月の最後の 5 日から続けて）")
    v = violations(p, res["roster"])
    for line in v:
        print(f"  {red}✗{end} {line}")
    print(f"{red}違反 {len(v)} 件{end}" if v else f"{green}✓ 違反 0 件：すべてのルールを満たしています{end}")
    sys.exit(1 if v else 0)


if __name__ == "__main__":
    main()
