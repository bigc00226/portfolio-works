"""分割：同じレビュー（全角・半角や空白だけが違うものも）が、学習・検証・テストの 2 つ以上に入らない"""
import unicodedata

from absa import data


def same(text):
    return "".join(unicodedata.normalize("NFKC", text).split())


def test_no_review_in_two_splits():
    train, valid, test = data.split(data.load())
    where = {}
    for name, rows in (("学習", train), ("検証", valid), ("テスト", test)):
        for r in rows:
            where.setdefault(same(r.text), set()).add(name)
    both = [k for k, v in where.items() if len(v) > 1]
    assert not both, f"{len(both)} 件のレビューが 2 つ以上に入っている：" + " / ".join(k[:18] for k in both[:3])
