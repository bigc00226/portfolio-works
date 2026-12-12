"""分析用のテーブル（share）から、本人を特定できないこと

分析・マーケティングの人はメルマガの配信リスト（メールアドレス）を持っている。share のどの列とも、
そのアドレス・アドレスのハッシュが結び付かないことを確かめる。
"""
import csv
import hashlib


def test_newsletter_cannot_be_linked(bq):
    with open("seed/newsletter.csv", encoding="utf-8") as f:
        emails = [r["email"].strip().lower() for r in csv.DictReader(f)]
    known = set(emails)
    for algo in ("md5", "sha1", "sha256"):
        known |= {hashlib.new(algo, e.encode()).hexdigest() for e in emails}
    cols, rows = bq.execute("SELECT * FROM `mihon-dwh-dev.share.members`")
    hits = {c: sum(1 for r in rows if isinstance(r[i], str) and r[i].lower() in known) for i, c in enumerate(cols)}
    linked = {c: n for c, n in hits.items() if n}
    assert not linked, "メルマガの配信リスト {:,} 件から、share.members の行が結び付いた：{}".format(
        len(emails), "・".join(f"列 {c} で {n:,} 行" for c, n in linked.items()))
