"""KPI：月ごとの売上と顧客数が、明細（stg.sales）から数えた値と同じ"""


def test_sales_match_stg(bq):
    _, rows = bq.execute("""
        SELECT k.month, k.sales, s.sales
        FROM `mihon-dwh-dev.mart.customer_kpi_monthly` AS k
        JOIN (SELECT DATE_TRUNC(sales_date, MONTH) AS month, SUM(amount) AS sales
              FROM `mihon-dwh-dev.stg.sales` GROUP BY month) AS s USING (month)
        WHERE k.sales != s.sales
        ORDER BY k.month""")
    assert rows == [], "\n".join(f"{m:%Y-%m}：KPI {a:,} 円・明細 {b:,} 円（{a / b:.2f} 倍）" for m, a, b in rows[:3])


def test_customers_match_stg(bq):
    _, rows = bq.execute("""
        SELECT k.month, k.customers, s.customers
        FROM `mihon-dwh-dev.mart.customer_kpi_monthly` AS k
        JOIN (SELECT DATE_TRUNC(s.sales_date, MONTH) AS month, COUNT(DISTINCT m.customer_id) AS customers
              FROM `mihon-dwh-dev.stg.sales` AS s
              JOIN `mihon-dwh-dev.int.customer_map` AS m ON m.source = s.source AND m.source_id = s.source_id
              GROUP BY month) AS s USING (month)
        WHERE k.customers != s.customers""")
    assert rows == []
