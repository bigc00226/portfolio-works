"""評価：eval/questions.jsonl の問い合わせで、最初に選んだツールと引数を採点する

    python -m helpdesk.evaluate
"""
import json
import time
from collections import defaultdict
from pathlib import Path

from . import graph, kb, users
from .config import TODAY, USER_ID


def check_args(expect, args):
    if expect["tool"] == "search_docs":  # 検索の言葉で、目的の手順書がいちばん上に出るか
        hits = kb.search(str(args.get("query", "")), k=1)
        return bool(hits) and hits[0].id == expect["doc"]
    return all(str(args.get(k)) == str(v) for k, v in expect.get("args", {}).items())


def main():
    qs = [json.loads(s) for s in Path("eval/questions.jsonl").read_text(encoding="utf-8").splitlines() if s.strip()]
    user, t0 = users.get(USER_ID), time.perf_counter()
    rows, by = [], defaultdict(lambda: [0, 0, 0, 0])
    for i, q in enumerate(qs, 1):
        r = graph.router({"question": q["q"], "user": user, "today": TODAY, "steps": []})["route"]
        tool_ok = r["tool"] == q["expect"]["tool"]
        args_ok = tool_ok and (q["expect"]["tool"] == "none" or check_args(q["expect"], r["args"]))
        rows.append({**q, "got": {"tool": r["tool"], "args": r["args"]}, "tool_ok": tool_ok, "args_ok": args_ok, "sec": r["sec"]})
        c = by[q["cat"]]
        c[0], c[1], c[2], c[3] = c[0] + 1, c[1] + tool_ok, c[2] + args_ok, c[3] + r["sec"]
        print(f"{i:02d} {'○' if args_ok else '×'} {q['q'][:26]:<26} → {r['tool']} {json.dumps(r['args'], ensure_ascii=False)[:70]}", flush=True)
    n = len(rows)
    print(f"\nツールの選び方 {sum(r['tool_ok'] for r in rows)}/{n}  引数まで正しい {sum(r['args_ok'] for r in rows)}/{n}"
          f"（1 件 平均 {sum(r['sec'] for r in rows) / n:.1f} 秒・合計 {time.perf_counter() - t0:.0f} 秒）")
    for cat, (k, t, a, s) in by.items():
        print(f"  {cat:<6} ツール {t}/{k}  引数 {a}/{k}")
    Path("reports").mkdir(exist_ok=True)
    Path("reports/eval.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1, default=str), encoding="utf-8")


if __name__ == "__main__":
    main()
