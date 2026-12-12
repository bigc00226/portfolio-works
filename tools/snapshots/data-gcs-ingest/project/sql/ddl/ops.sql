CREATE SCHEMA IF NOT EXISTS ops;

CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.ops.ingest_log` (
  processed_at TIMESTAMP NOT NULL,
  _file STRING NOT NULL,
  _source STRING NOT NULL,
  event_id STRING,                -- Eventarc のイベント ID（再処理は NULL）
  how STRING NOT NULL,            -- イベント・再処理
  rows_loaded INT64 NOT NULL,
  rows_quarantined INT64 NOT NULL
)
PARTITION BY DATE(processed_at)
OPTIONS (description = "取り込みの記録（1 回の処理で 1 行）");
