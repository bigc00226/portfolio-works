-- 基幹（MySQL）のテーブルと同じ列。DATETIME は TIMESTAMP（日本時間を UTC に直した時刻）
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_mysql.stores` (
  store_code STRING NOT NULL,
  store_name STRING NOT NULL,
  is_online BOOL NOT NULL,
  opened_on DATE NOT NULL
);

CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_mysql.products` (
  product_code STRING NOT NULL,
  product_name STRING NOT NULL,
  category STRING NOT NULL,
  unit_price INT64 NOT NULL
);

CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_mysql.orders` (
  order_id INT64 NOT NULL,
  store_code STRING NOT NULL,
  ordered_at TIMESTAMP NOT NULL,
  member_id INT64,
  total_amount INT64 NOT NULL,
  status STRING NOT NULL,
  shipped_at TIMESTAMP
);

CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_mysql.order_items` (
  item_id INT64 NOT NULL,
  order_id INT64 NOT NULL,
  product_code STRING NOT NULL,
  qty INT64 NOT NULL,
  unit_price INT64 NOT NULL
);

CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_mysql.daily_closing` (
  business_date DATE NOT NULL,
  store_code STRING NOT NULL,
  order_count INT64 NOT NULL,
  total_amount INT64 NOT NULL
);
