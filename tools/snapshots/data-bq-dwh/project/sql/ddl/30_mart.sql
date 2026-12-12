-- 日次売上（店舗 × 商品）：レポート・ダッシュボードはここを読む
CREATE OR REPLACE TABLE `mihon-dwh-dev.mart.sales_daily`
PARTITION BY sales_date
CLUSTER BY store_code, product_code
OPTIONS (
  require_partition_filter = TRUE,
  description = '日次売上（店舗×商品・税込・キャンセル除く）'
)
AS
SELECT
  i.order_date AS sales_date,
  i.store_code,
  i.product_code,
  p.category,
  COUNT(DISTINCT i.order_id) AS orders,
  SUM(i.qty) AS qty,
  SUM(i.amount) AS amount
FROM `mihon-dwh-dev.stg.order_items` AS i
JOIN `mihon-dwh-dev.raw_mysql.products` AS p USING (product_code)
GROUP BY sales_date, store_code, product_code, category;
