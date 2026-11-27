"""学習・検証・テストの分け方"""
import random
from collections import defaultdict

TRAIN_DAYS = ["2026-11-01", "2026-11-02", "2026-11-03"]
TEST_DAYS = ["2026-11-04"]                                 # 11/4 の朝の果実：最後に 1 回だけ評価する


def split(rows, val_frac=0.2, seed=0):
    """果実ごとに分ける（同じ果実の 4 枚は必ず同じ側に）。等級ごとに 2 割の果実を検証へ"""
    by_grade = defaultdict(list)
    for fid, g in sorted({(r["fruit_id"], r["grade"]) for r in rows}):
        by_grade[g].append(fid)
    rng = random.Random(seed)
    val = set()
    for g in sorted(by_grade):
        fids = by_grade[g]
        rng.shuffle(fids)
        val |= set(fids[: round(len(fids) * val_frac)])
    return [r for r in rows if r["fruit_id"] not in val], [r for r in rows if r["fruit_id"] in val]


def describe(train, val):
    nf = lambda rows: len({r["fruit_id"] for r in rows})
    return f"学習 {len(train):,} 枚（{nf(train)} 果）  検証 {len(val):,} 枚（{nf(val)} 果）"
