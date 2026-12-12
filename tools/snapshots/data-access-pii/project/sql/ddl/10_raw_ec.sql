-- 本番は schemas/raw_ec.members.json（ポリシータグ付き）で作る。ローカルの検証では同じ列で
CREATE OR REPLACE TABLE `mihon-dwh-dev.raw_ec.members` (
  member_id STRING NOT NULL,
  name_kana STRING,   -- 個人情報（高）
  email STRING,       -- 個人情報（高）
  phone STRING,       -- 個人情報（高）
  birth_year INT64,
  prefecture STRING,
  created_at TIMESTAMP
);
