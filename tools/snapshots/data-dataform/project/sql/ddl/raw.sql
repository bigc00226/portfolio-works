-- raw：ETL が読み込むデータ（Dataform からは declaration で参照する）
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.raw`;

CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.raw.ec_orders` (
  order_id STRING NOT NULL,
  member_id STRING,
  ordered_at TIMESTAMP NOT NULL,
  status STRING NOT NULL,
  amount INT64 NOT NULL,
  shipping_fee INT64 NOT NULL,
  updated_at TIMESTAMP NOT NULL,
  _loaded_at TIMESTAMP NOT NULL
)
PARTITION BY DATE(_loaded_at)
OPTIONS (description = "EC の注文。ETL が毎晩 2 時に、前日に作成・更新された注文を追記する（amount は送料を含む）");
