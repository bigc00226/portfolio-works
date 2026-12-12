-- 直近 7 日の KPI と、raw にある注文の数（注文番号の数）をくらべる。orders + cancelled = orders_in_raw のはず
SELECT
  k.order_date,
  k.orders,
  k.cancelled,
  r.orders_in_raw,
  k.sales
FROM `mihon-dwh-dev.marts.kpi_daily_sales` AS k
JOIN (
  SELECT DATE(ordered_at, "Asia/Tokyo") AS order_date, COUNT(DISTINCT order_id) AS orders_in_raw
  FROM `mihon-dwh-dev.raw.ec_orders`
  GROUP BY order_date
) AS r USING (order_date)
ORDER BY k.order_date DESC
LIMIT 7
