"""社内の手順書（docs_kb/*.md）の検索：文字の 2-gram の BM25（日本語を単語に分けなくてよい）"""
import math
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

KB = Path("docs_kb")


@dataclass
class Doc:
    id: str
    title: str
    text: str


def grams(s):
    s = re.sub(r"\s+", "", s.lower())
    return [s[i:i + 2] for i in range(len(s) - 1)]


def load():
    docs = []
    for p in sorted(KB.glob("*.md")):
        text = p.read_text(encoding="utf-8")
        docs.append(Doc(p.stem, text.splitlines()[0].lstrip("# ").strip(), text))
    return docs


def search(query, k=2):
    docs = load()
    bags = [Counter(grams(d.title * 2 + d.text)) for d in docs]  # 題名は 2 倍に数える
    avg = sum(sum(b.values()) for b in bags) / len(bags)
    df = Counter(g for b in bags for g in b)
    scored = []
    for d, b in zip(docs, bags):
        n, s = sum(b.values()), 0.0
        for g in set(grams(query)):
            if g in b:
                idf = math.log(1 + (len(docs) - df[g] + 0.5) / (df[g] + 0.5))
                s += idf * b[g] * 2.2 / (b[g] + 1.2 * (0.25 + 0.75 * n / avg))
        scored.append((s, d))
    return [d for s, d in sorted(scored, key=lambda x: -x[0])[:k] if s > 0]
