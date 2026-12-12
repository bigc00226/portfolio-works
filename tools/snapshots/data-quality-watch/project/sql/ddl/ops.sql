CREATE SCHEMA IF NOT EXISTS ops;

CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.ops.dq_results` (
  run_at TIMESTAMP NOT NULL,
  target_date DATE NOT NULL,
  check_name STRING NOT NULL,  -- 到着・件数・重複・NULL
  table_name STRING NOT NULL,
  ok BOOL NOT NULL,
  detail STRING
)
PARTITION BY target_date
OPTIONS (description = "データ品質のチェックの結果（1 チェック 1 行）。mihon-dq-watch が毎朝書く");
