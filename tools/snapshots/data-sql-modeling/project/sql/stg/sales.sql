-- 会員の売上（EC はキャンセルを除く・店舗はカードを出した買い物）。売上日は日本時間
CREATE OR REPLACE TABLE `mihon-dwh-dev.stg.sales`
PARTITION BY sales_date AS
SELECT
  'EC' AS channel,
  'EC' AS source,
  member_id AS source_id,
  order_id AS sales_id,
  DATE(ordered_at, 'Asia/Tokyo') AS sales_date,
  amount
FROM `mihon-dwh-dev.raw_ec.orders`
WHERE status != 'cancelled'
UNION ALL
SELECT
  'STORE',
  'POS',
  card_no,
  receipt_no,
  DATE(sold_at, 'Asia/Tokyo'),
  amount
FROM `mihon-dwh-dev.raw_pos.sales`
WHERE card_no IS NOT NULL;
