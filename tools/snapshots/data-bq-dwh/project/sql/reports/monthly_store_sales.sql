-- 月次の店舗別売上（Looker Studio「店舗別売上」のデータソース。@month_start は月の初日）
SELECT
  s.store_name,
  SUM(d.qty) AS qty,
  SUM(d.amount) AS amount
FROM `mihon-dwh-dev.mart.sales_daily` AS d
JOIN `mihon-dwh-dev.raw_mysql.stores` AS s USING (store_code)
WHERE d.sales_date >= @month_start
  AND d.sales_date < DATE_ADD(@month_start, INTERVAL 1 MONTH)
GROUP BY s.store_name
ORDER BY amount DESC;
