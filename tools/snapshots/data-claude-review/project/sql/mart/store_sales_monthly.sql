-- 店舗ごと・月ごとの売上・客数・客単価・点数（2026 年 8〜10 月）
-- grain: store_code, month
-- check: SUM(sales) = SELECT SUM(total) FROM `mihon-dwh-dev.raw_pos.orders` WHERE order_date BETWEEN '2026-08-01' AND '2026-10-31'
CREATE OR REPLACE TABLE `mihon-dwh-dev.mart.store_sales_monthly` AS
WITH items AS (  -- 明細は先に注文ごとに集計する（注文と同じ粒度に）
  SELECT order_id, SUM(quantity) AS items
  FROM `mihon-dwh-dev.raw_pos.order_items`
  WHERE order_date BETWEEN '2026-08-01' AND '2026-10-31'
  GROUP BY order_id
)
SELECT
  o.store_code,
  s.store_name,
  DATE_TRUNC(o.order_date, MONTH) AS month,
  COUNT(*) AS orders,
  SUM(o.total) AS sales,
  SUM(i.items) AS items,
  ROUND(SUM(o.total) / COUNT(*)) AS avg_order_value
FROM `mihon-dwh-dev.raw_pos.orders` AS o
LEFT JOIN items AS i ON i.order_id = o.order_id
JOIN `mihon-dwh-dev.raw_pos.stores` AS s ON s.store_code = o.store_code
WHERE o.order_date BETWEEN '2026-08-01' AND '2026-10-31'
GROUP BY o.store_code, s.store_name, month;
