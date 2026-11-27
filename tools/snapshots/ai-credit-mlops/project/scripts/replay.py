"""本番の申込（data/production.csv：チェックアウトの形）を、期間を決めて API に送る

    python scripts/replay.py --from 2026-11-01 --to 2026-11-07
"""
import argparse
import time

import httpx
import pandas as pd

API = "http://127.0.0.1:4831"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="start", required=True)
    ap.add_argument("--to", dest="end", required=True)
    a = ap.parse_args()
    df = pd.read_csv("data/production.csv", parse_dates=["applied_at"])
    df = df[(df.applied_at >= a.start) & (df.applied_at < pd.Timestamp(a.end) + pd.Timedelta(days=1))]
    t0, res = time.perf_counter(), []
    with httpx.Client(base_url=API, timeout=10) as c:
        for row in df.to_dict("records"):
            row["applied_at"] = row["applied_at"].isoformat()
            r = c.post("/score", json=row)
            r.raise_for_status()
            res.append({**r.json(), "customer_id": row["customer_id"]})
    out = pd.DataFrame(res)
    print(f"{a.start}〜{a.end} の申込 {len(out):,} 件を送信（{time.perf_counter() - t0:.1f} 秒）")
    for m, g in out.groupby("model"):
        print(f"  {m:<14} {len(g):>4} 件  承認 {(g.decision == '承認').mean():.1%}")
    g = out.groupby("customer_id").model.agg(["size", "nunique"])
    rep = g[g["size"] > 1]
    print(f"  同じ申込者が 2 回以上：{len(rep)} 人（モデルが変わった人 {(rep['nunique'] > 1).sum()} 人）")


if __name__ == "__main__":
    main()
