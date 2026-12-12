-- 顧客の KPI（月次）：購入した顧客・売上・客単価・リピート・併用・新規（docs/kpi.md）
CREATE OR REPLACE TABLE `mihon-dwh-dev.mart.customer_kpi_monthly` AS
WITH sales AS (
  SELECT m.customer_id, s.channel, s.sales_date, s.amount
  FROM `mihon-dwh-dev.stg.sales` AS s
  JOIN `mihon-dwh-dev.int.customer_map` AS m
    ON m.source = s.source AND m.source_id = s.source_id
),
customers AS (  -- 顧客ごとにまとめる：いちばん早い登録日
  SELECT customer_id, MIN(registered_on) AS first_registered
  FROM `mihon-dwh-dev.int.customer_map`
  GROUP BY customer_id
),
monthly AS (  -- 顧客ごと・月ごと
  SELECT
    customer_id,
    DATE_TRUNC(sales_date, MONTH) AS month,
    COUNT(*) AS purchases,
    SUM(amount) AS amount,
    COUNT(DISTINCT channel) AS channels
  FROM sales
  GROUP BY customer_id, month
)
SELECT
  m.month,
  COUNT(*) AS customers,
  SUM(m.amount) AS sales,
  CAST(ROUND(SUM(m.amount) / COUNT(*)) AS INT64) AS sales_per_customer,
  COUNTIF(m.purchases >= 2) AS repeat_customers,
  COUNTIF(m.channels = 2) AS omni_customers,
  COUNTIF(DATE_TRUNC(c.first_registered, MONTH) = m.month) AS new_customers
FROM monthly AS m
JOIN customers AS c USING (customer_id)
GROUP BY m.month;
