"""raw_mysql・stg の突き合わせ：基幹（MySQL）の値と 1 件・1 円も違わないこと"""


def test_counts_match_dump(bq):
    _, rows = bq.execute("SELECT COUNT(*) FROM `mihon-dwh-dev.raw_mysql.orders`")
    assert rows[0][0] == 406_337  # ダンプの orders の行数


def test_not_shipped_is_null(bq):
    # 未発送（PAID）の受注は shipped_at が NULL（MySQL のゼロ日付）
    _, rows = bq.execute(
        "SELECT COUNTIF(shipped_at IS NULL), COUNT(*) FROM `mihon-dwh-dev.raw_mysql.orders` WHERE status = 'PAID'")
    assert rows[0][0] == rows[0][1] > 0


def test_daily_totals_match_closing(bq):
    """日別・店舗別の売上が、基幹の日次締め（daily_closing）と同じ"""
    _, diff = bq.execute("""
        SELECT c.business_date, c.store_code, c.total_amount, IFNULL(s.amount, 0)
        FROM `mihon-dwh-dev.raw_mysql.daily_closing` AS c
        LEFT JOIN (
          SELECT order_date, store_code, SUM(total_amount) AS amount
          FROM `mihon-dwh-dev.stg.orders`
          WHERE status <> 'CANCELLED'
          GROUP BY order_date, store_code
        ) AS s ON s.order_date = c.business_date AND s.store_code = c.store_code
        WHERE c.total_amount <> IFNULL(s.amount, 0)
        ORDER BY c.business_date DESC, c.store_code""")
    examples = "、".join(f"{d} {s} 締め {a:,} 円・DWH {b:,} 円" for d, s, a, b in diff[:2])
    assert not diff, f"{len(diff):,} 件（日 × 店舗）が基幹の締めと合わない：{examples}"
