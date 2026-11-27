"""カナリア：申込者の 10% を challenger に。同じ申込者は何度でも同じモデル"""
from collections import Counter

from credit import routing


def test_canary_share_is_about_10_percent():
    ids = [f"C-{i:06d}" for i in range(20000)]
    share = sum(routing.use_challenger(c, 0.1) for c in ids) / len(ids)
    assert 0.09 <= share <= 0.11


def test_same_customer_always_gets_the_same_model(api, test_rows, checkout):
    client = api("canary", 0.1)
    req = checkout(test_rows.iloc[0])
    seen = Counter()
    for _ in range(30):
        r = client.post("/score", json=req).json()
        seen[f"{r['model']} PD {r['pd']:.3f} {r['decision']}"] += 1
    assert len(seen) == 1, f"同じ申込者 {req['customer_id']} に {dict(seen)}"
