-- EC 基盤の受注・物流会社の配送状況・ジョブの実行記録
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.raw_ec` OPTIONS (location = 'asia-northeast1');
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.raw_carrier` OPTIONS (location = 'asia-northeast1');
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.ops` OPTIONS (location = 'asia-northeast1');

CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.raw_ec.orders` (
  order_id INT64 NOT NULL,
  member_id INT64,
  status STRING NOT NULL,
  total_amount INT64 NOT NULL,
  ordered_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL
)
PARTITION BY DATE(ordered_at, 'Asia/Tokyo')
CLUSTER BY order_id;

CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.raw_ec.orders_stage` (
  order_id INT64, member_id INT64, status STRING, total_amount INT64, ordered_at TIMESTAMP, updated_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.raw_carrier.shipments` (
  tracking_no STRING NOT NULL,
  order_id INT64 NOT NULL,
  carrier_status STRING NOT NULL,
  status_at TIMESTAMP NOT NULL,
  file_date DATE NOT NULL
)
PARTITION BY file_date;

-- 実行の記録：1 回の実行で 1 行（失敗の理由も残す）
CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.ops.job_runs` (
  run_id STRING NOT NULL,
  job STRING NOT NULL,
  execution STRING,
  attempt INT64,
  target_date DATE NOT NULL,
  started_at TIMESTAMP NOT NULL,
  finished_at TIMESTAMP,
  status STRING NOT NULL,
  orders INT64,
  shipments INT64,
  error STRING
)
PARTITION BY DATE(started_at, 'Asia/Tokyo');
