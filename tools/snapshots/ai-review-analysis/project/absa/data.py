"""レビューの読み込みと分割（学習・検証・テスト）"""
import csv
import random
import statistics
import unicodedata
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from . import labels as L

DATA = Path(__file__).resolve().parent.parent / "data"


@dataclass
class Review:
    review_id: str
    product_id: str
    rating: int
    text: str
    labels: set


def load(path=DATA / "reviews.csv"):
    with open(path, encoding="utf-8", newline="") as f:
        return [Review(r["review_id"], r["product_id"], int(r["rating"]), r["text"], L.parse(r["labels"]))
                for r in csv.DictReader(f)]


def products(path=DATA / "products.csv"):
    with open(path, encoding="utf-8", newline="") as f:
        return {r["product_id"]: r for r in csv.DictReader(f)}


def normalize(text):
    """全角・半角と空白の違いをなくす（同じレビューかどうかを見分けるため）"""
    return "".join(unicodedata.normalize("NFKC", text).split())


def split(reviews, seed=0, valid=0.15, test=0.15):
    """同じ文のレビューは 1 件にまとめてから分ける（本品と詰め替えに同じ文が投稿されていることがある）"""
    uniq = {}
    for r in reviews:
        uniq.setdefault(normalize(r.text), r)
    rows = sorted(uniq.values(), key=lambda r: r.review_id)
    random.Random(seed).shuffle(rows)
    n_te, n_va = round(len(rows) * test), round(len(rows) * valid)
    return rows[n_te + n_va:], rows[n_te:n_te + n_va], rows[:n_te]


def main():
    from . import model

    rows = load()
    print(f"レビュー {len(rows)} 件・商品 {len({r.product_id for r in rows})} 種類（架空の EC「みほんコスメ」）")
    c = Counter(l for r in rows for l in r.labels)
    for a in L.ASPECTS:
        print(f"  {a:<4}  肯定 {c[a + '+']:>3}  否定 {c[a + '-']:>3}")
    print(f"  観点なし {sum(1 for r in rows if not r.labels)} 件")
    n = sorted(len(model.tokenizer()(r.text)["input_ids"]) for r in rows)
    print(f"トークン数  中央値 {statistics.median(n):.0f}  64 以下 {sum(1 for x in n if x <= 64) / len(n):.0%}  最大 {n[-1]}")
    tr, va, te = split(rows)
    print(f"分割  学習 {len(tr)}  検証 {len(va)}  テスト {len(te)}")


if __name__ == "__main__":
    main()
