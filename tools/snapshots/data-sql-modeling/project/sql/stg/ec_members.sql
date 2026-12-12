-- EC の会員：Web のフォームで入力（電話番号は数字だけ・カナは全角）
CREATE OR REPLACE TABLE `mihon-dwh-dev.stg.ec_members` AS
SELECT
  member_id,
  REPLACE(name_kana, ' ', '') AS kana_norm,
  phone AS phone_norm,
  DATE(created_at, 'Asia/Tokyo') AS registered_on
FROM `mihon-dwh-dev.raw_ec.members`;
