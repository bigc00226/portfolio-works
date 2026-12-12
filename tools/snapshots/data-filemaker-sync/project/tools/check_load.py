"""読み込みの確認（取り込みのあとに実行）：FileMaker の件数と BigQuery の行数・外部キー・合計金額

  python -m tools.check_load        NG があれば終了コード 1
"""
import sys

from fmsync import config
from fmsync.fm_client import FileMakerClient
from fmsync.warehouse import PROJECT, warehouse


def T(name: str) -> str:
    return f"`{PROJECT}.{config.DATASET}.{name}`"


def main() -> int:
    ng = 0
    wh = warehouse()
    one = lambda sql: wh.query(sql)[1][0][0]  # noqa: E731
    print("件数（FileMaker → BigQuery）")
    with FileMakerClient() as fm:
        for layout, table, _ in (config.CUSTOMERS, config.QUOTES, config.LINES):
            n_fm = fm.get_records(layout, 1, 1)["dataInfo"]["foundCount"]
            n_bq = one(f"SELECT COUNT(*) FROM {T(table)}")
            ng += n_fm != n_bq
            print(f"  {table:<12}{n_fm:>8,} 件 →{n_bq:>8,} 行  " + ("OK" if n_fm == n_bq else f"NG（{n_fm - n_bq:,} 行少ない）"))

    orphans = one(f"SELECT COUNT(*) FROM {T('quote_lines')} l LEFT JOIN {T('quotes')} q USING (quote_id) WHERE q.quote_id IS NULL")
    ng += bool(orphans)
    print("外部キー（明細の quote_id が見積にある）  " + ("OK" if not orphans else f"NG {orphans:,} 行"))
    no_date = one(f"SELECT COUNTIF(quote_date IS NULL) FROM {T('quotes')}")
    ng += bool(no_date)
    print("見積日（quote_date が空でない）  " + ("OK" if not no_date else f"NG {no_date:,} 件"))
    _, bad = wh.query(f"""
        SELECT q.quote_id, q.total, COUNT(l.line_id) AS n_lines, COALESCE(SUM(l.amount), 0) AS line_total
        FROM {T('quotes')} AS q LEFT JOIN {T('quote_lines')} AS l USING (quote_id)
        GROUP BY q.quote_id, q.total
        HAVING q.total != COALESCE(SUM(l.amount), 0)
        ORDER BY q.quote_id""")
    ng += bool(bad)
    print("合計金額（見積の total ＝ 明細の amount の合計）  " + ("OK" if not bad else f"NG {len(bad)} 件"))
    for qid, total, n, s in bad[:5]:
        print(f"  {qid}  total {total:>11,}  明細 {n:>3} 行 {s:>11,}")
    wh.close()
    print("NG があります" if ng else "すべて OK")
    return 1 if ng else 0


if __name__ == "__main__":
    sys.exit(main())
