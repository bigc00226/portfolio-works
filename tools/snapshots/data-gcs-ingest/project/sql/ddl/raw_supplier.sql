CREATE SCHEMA IF NOT EXISTS raw_supplier;

CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.raw_supplier.asn` (
  po_no STRING NOT NULL,          -- 発注番号
  jan STRING NOT NULL,            -- JAN コード
  item_name STRING,               -- 品名
  qty INT64 NOT NULL,             -- 数量
  delivery_date DATE NOT NULL,    -- 納品予定日
  store_code STRING NOT NULL,     -- 納品先の店舗
  _source STRING NOT NULL,        -- 取引先（バケットのフォルダー）
  _file STRING NOT NULL,          -- gs://バケット/名前#世代
  _row INT64 NOT NULL,            -- ファイルの行番号（1 行目は見出し）
  _loaded_at TIMESTAMP NOT NULL
)
PARTITION BY delivery_date
CLUSTER BY _source, store_code
OPTIONS (description = "取引先の納品予定（ASN）。ingest-asn がファイルごとに取り込む");

CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.raw_supplier.quarantine` (
  _file STRING NOT NULL,
  _row INT64 NOT NULL,            -- 0 はファイル全体（文字コード・見出し）
  reason STRING NOT NULL,
  raw STRING,                     -- 元の値（見出し: 値 の JSON）
  _source STRING NOT NULL,
  _loaded_at TIMESTAMP NOT NULL,
  resolved_at TIMESTAMP           -- 再処理で取り込んだ時刻（NULL は未解決）
)
PARTITION BY DATE(_loaded_at)
OPTIONS (description = "取り込めなかった行。原因を直したら python -m ingest.reprocess で取り込み直す");
