-- raw_pos：店舗のレジ（POS）の注文と明細。どちらも注文日で日ごとにパーティション分割
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_pos.stores` (
  store_code STRING NOT NULL,
  store_name STRING NOT NULL,
  opened_on DATE
)
OPTIONS (description = '店舗（1 行 1 店舗）');
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_pos.orders` (
  order_id STRING NOT NULL,
  store_code STRING NOT NULL,
  order_date DATE NOT NULL,
  ordered_at TIMESTAMP NOT NULL,
  total INT64 NOT NULL,       -- 注文の合計金額（税込）＝ 明細の amount の合計
  payment STRING              -- cash / card / qr
)
PARTITION BY order_date
CLUSTER BY store_code
OPTIONS (description = '注文（1 行 1 注文）');
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_pos.order_items` (
  order_id STRING NOT NULL,
  order_date DATE NOT NULL,
  line_no INT64 NOT NULL,
  item_code STRING NOT NULL,
  quantity INT64 NOT NULL,
  amount INT64 NOT NULL       -- この行の金額（税込）
)
PARTITION BY order_date
CLUSTER BY order_id
OPTIONS (description = '注文の明細（1 行 1 商品）');
