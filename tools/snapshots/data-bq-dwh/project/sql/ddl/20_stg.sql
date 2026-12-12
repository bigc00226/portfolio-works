-- 受注：営業日（日本時間の日付）でパーティション分割、店舗でクラスタリング
CREATE OR REPLACE TABLE `mihon-dwh-dev.stg.orders`
PARTITION BY order_date
CLUSTER BY store_code
AS
SELECT
  order_id,
  store_code,
  ordered_at,
  DATE(ordered_at, 'Asia/Tokyo') AS order_date,
  member_id,
  total_amount,
  status,
  shipped_at
FROM `mihon-dwh-dev.raw_mysql.orders`;

-- 受注明細（キャンセルを除く）：受注の営業日・店舗を持たせる
CREATE OR REPLACE TABLE `mihon-dwh-dev.stg.order_items`
PARTITION BY order_date
CLUSTER BY store_code, product_code
AS
SELECT
  i.item_id,
  i.order_id,
  o.order_date,
  o.store_code,
  i.product_code,
  i.qty,
  i.unit_price,
  i.qty * i.unit_price AS amount
FROM `mihon-dwh-dev.raw_mysql.order_items` AS i
JOIN `mihon-dwh-dev.stg.orders` AS o USING (order_id)
WHERE o.status <> 'CANCELLED';
