"""評価：注釈つきのサンプル（data/gold.json）で

    python -m contract.evaluate          注意する条項の目印：種類ごとの適合率・再現率
    python -m contract.evaluate --pii    個人情報のマスキング：種類ごとの再現率と、隠した範囲の適合率
"""
import json
import sys
from collections import Counter
from pathlib import Path

from . import mask
from .checks import CHECKS, check
from .split import CONTRACTS, split

GOLD = json.loads((CONTRACTS.parent / "gold.json").read_text(encoding="utf-8"))


def pct(a, b):
    return f"{a / b:.3f}" if b else "  -  "


def clauses():
    out = {}
    for name, g in GOLD.items():
        for a in split((CONTRACTS / name).read_text(encoding="utf-8")):
            for p in a.paragraphs:
                key = f"{a.no}-{p.no}"
                out[(name, key)] = (p.full(), set(g["flags"].get(key, [])))
    return out


def eval_checks():
    tp, fp, fn = Counter(), Counter(), Counter()
    wrong = []
    items = clauses()
    for (name, key), (text, gold) in items.items():
        got = set(check(text))
        for c in got & gold:
            tp[c] += 1
        for c in got - gold:
            fp[c] += 1
            wrong.append(f"  誤検出  {CHECKS[c]:<10} {name} 第{key.replace('-', '条 第')}項  {text[:34]}")
        for c in gold - got:
            fn[c] += 1
            wrong.append(f"  見逃し  {CHECKS[c]:<10} {name} 第{key.replace('-', '条 第')}項  {text[:34]}")
    print(f"注意する条項の目印  契約書 {len(GOLD)} 通・項 {len(items)}")
    print("  種類                 正解  適合率  再現率")
    for c, label in CHECKS.items():
        print(f"  {label:<12}         {tp[c] + fn[c]:>3}   {pct(tp[c], tp[c] + fp[c])}   {pct(tp[c], tp[c] + fn[c])}")
    T, F, N = sum(tp.values()), sum(fp.values()), sum(fn.values())
    print(f"  全体                 {T + N:>3}   {pct(T, T + F)}   {pct(T, T + N)}")
    if wrong:
        print()
        print("\n".join(wrong))


def eval_pii():
    hit, total, used, spans_n = Counter(), Counter(), 0, 0
    misses = []
    for name, g in GOLD.items():
        text = (CONTRACTS / name).read_text(encoding="utf-8")
        spans = mask.find(text)
        covered = lambda s, e: any(a <= s and e <= b for a, b, _ in spans)   # noqa: E731
        golds = []
        for word, kind in g["pii"]:
            start = text.find(word)
            while start >= 0:
                golds.append((start, start + len(word)))
                total[kind] += 1
                if covered(start, start + len(word)):
                    hit[kind] += 1
                else:
                    near = mask.mask(text[max(0, start - 4):start + len(word) + 4], [(s - max(0, start - 4), e - max(0, start - 4), k) for s, e, k in spans if s < start + len(word) + 4 and e > start - 4])
                    misses.append(f"  {kind}  {word}  → {near.strip()}")
                start = text.find(word, start + 1)
        spans_n += len(spans)
        used += sum(1 for s, e, _ in spans if any(s < b and a < e for a, b in golds))
    print(f"個人情報のマスキング  契約書 {len(GOLD)} 通")
    print("  種類    正解  再現率")
    for kind in ["人名", "組織", "住所", "電話", "口座", "金額", "日付"]:
        print(f"  {kind}   {total[kind]:>4}   {pct(hit[kind], total[kind])}")
    print(f"  全体   {sum(total.values()):>4}   {pct(sum(hit.values()), sum(total.values()))}   隠した範囲 {spans_n} の適合率 {pct(used, spans_n)}")
    if misses:
        print("\n隠しきれなかったもの")
        print("\n".join(misses))


if __name__ == "__main__":
    eval_pii() if "--pii" in sys.argv else eval_checks()
