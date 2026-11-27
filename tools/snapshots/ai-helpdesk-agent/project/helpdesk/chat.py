"""コマンドラインで問い合わせる（グラフの進み方を表示）

    python -m helpdesk.chat "有給はあと何日残っていますか？"
"""
import json
import sys
import time

from . import graph, users
from .config import TODAY, USER_ID


def main():
    t0 = time.perf_counter()
    state = {"question": sys.argv[1], "user": users.get(USER_ID), "today": TODAY, "steps": []}
    for update in graph.build().stream(state, {"recursion_limit": 25}, stream_mode="updates"):
        for node, out in update.items():
            if node == "router":
                r = out["route"]
                print(f"router  → {r['tool']} {json.dumps(r['args'], ensure_ascii=False)}（{r['sec']} 秒）", flush=True)
            elif node == "tools":
                s = out["steps"][-1]
                print(f"tools   → {json.dumps(s['result'], ensure_ascii=False)[:150]}", flush=True)
            else:
                print(f"answer  → {out['answer']}（{out['answer_sec']} 秒）", flush=True)
    print(f"合計 {time.perf_counter() - t0:.1f} 秒")


if __name__ == "__main__":
    main()
