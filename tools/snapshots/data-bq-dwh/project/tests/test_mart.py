"""mart：集計が stg と合うこと、レポートが 1 か月分のパーティションだけを読むこと"""
from pathlib import Path


def test_october_matches_stg(bq):
    _, rows = bq.execute("""
        SELECT
          (SELECT SUM(amount) FROM `mihon-dwh-dev.mart.sales_daily`
            WHERE sales_date BETWEEN '2026-10-01' AND '2026-10-31'),
          (SELECT SUM(amount) FROM `mihon-dwh-dev.stg.order_items`
            WHERE order_date BETWEEN '2026-10-01' AND '2026-10-31')""")
    assert rows[0][0] == rows[0][1]


def test_report_reads_one_month(bq):
    sql = Path("sql/reports/monthly_store_sales.sql").read_text(encoding="utf-8")
    import datetime as dt
    r = bq.dry_run(sql, {"month_start": dt.date(2026, 10, 1)})
    sales = next(t for t in r["tables"] if t["table"] == "mart.sales_daily")
    assert sales["parts"] == 31
