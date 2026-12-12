-- FileMaker（法人営業の見積ファイル mihon_houjin）を、そのままの形で入れるテーブル。取り込みは毎回、全件を入れ替える
-- 主キー・外部キーは NOT ENFORCED（BigQuery は確かめない）。つながりは tools/check_load.py で確かめる
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.filemaker_raw`;

CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.filemaker_raw.customers` (
  customer_id STRING NOT NULL,
  company STRING,
  industry STRING,
  prefecture STRING,
  PRIMARY KEY (customer_id) NOT ENFORCED
)
OPTIONS (description = 'FileMaker の取引先（レイアウト 取引先_API）');

CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.filemaker_raw.quotes` (
  quote_id STRING NOT NULL,
  customer_id STRING,
  quote_date DATE,
  valid_until DATE,
  sales_rep STRING,
  status STRING,
  total INT64,
  PRIMARY KEY (quote_id) NOT ENFORCED,
  FOREIGN KEY (customer_id) REFERENCES `mihon-dwh-dev.filemaker_raw.customers` (customer_id) NOT ENFORCED
)
OPTIONS (description = 'FileMaker の見積（レイアウト 見積_API）。total は FileMaker の計算フィールド（明細の金額の合計）');

-- ポータル「明細」の中身を、見積につながる子テーブルとして持つ（quote_id が外部キー）
CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.filemaker_raw.quote_lines` (
  line_id STRING NOT NULL,
  quote_id STRING NOT NULL,
  line_no INT64,
  product_code STRING,
  product_name STRING,
  qty INT64,
  unit_price INT64,
  amount INT64,
  PRIMARY KEY (line_id) NOT ENFORCED,
  FOREIGN KEY (quote_id) REFERENCES `mihon-dwh-dev.filemaker_raw.quotes` (quote_id) NOT ENFORCED
)
OPTIONS (description = 'FileMaker の見積明細（見積_API のポータル「明細」）');
