-- raw：元のシステムの列のまま（毎朝の連携で入れ替える）
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_ec.members` (
  member_id STRING NOT NULL,
  name_kana STRING,           -- 全角カナ・姓と名の間に半角スペース（Web のフォーム）
  phone STRING,               -- 数字だけ
  email STRING,
  created_at TIMESTAMP
);
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_ec.orders` (
  order_id STRING NOT NULL,
  member_id STRING NOT NULL,
  ordered_at TIMESTAMP NOT NULL,
  amount INT64 NOT NULL,      -- 税込
  status STRING NOT NULL      -- shipped / cancelled
);
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_ec.card_links` (
  card_no STRING NOT NULL,    -- アプリで本人がカードを連携した組
  member_id STRING NOT NULL,
  linked_at TIMESTAMP
);
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_pos.cards` (
  card_no STRING NOT NULL,
  store_code STRING NOT NULL, -- 発行した店（HQ は本部の再発行）
  name_kana STRING,           -- 申込書から店員が入力
  phone STRING,
  issued_on STRING            -- レジの書き出しのまま（文字列）
);
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_pos.sales` (
  receipt_no STRING NOT NULL,
  store_code STRING NOT NULL,
  card_no STRING,             -- カードを出さなかった買い物は空
  sold_at TIMESTAMP NOT NULL,
  amount INT64 NOT NULL       -- 税込
);
