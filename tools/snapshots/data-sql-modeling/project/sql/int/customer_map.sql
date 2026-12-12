-- 名寄せ：EC の会員と店舗のカードを共通の顧客 ID に
-- 同じ人 = 電話番号とカナ氏名がどちらも同じ（家族で同じ電話番号でも、名前が違えば別の人）
CREATE OR REPLACE TABLE `mihon-dwh-dev.int.customer_map` AS
WITH accounts AS (
  SELECT 'EC' AS source, member_id AS source_id, kana_norm, phone_norm, registered_on
  FROM `mihon-dwh-dev.stg.ec_members`
  UNION ALL
  SELECT 'POS', card_no, kana_norm, phone_norm, registered_on
  FROM `mihon-dwh-dev.stg.pos_cards`
)
SELECT
  source,
  source_id,
  CONCAT('C', SUBSTR(TO_HEX(SHA256(
    IF(LENGTH(phone_norm) IN (10, 11), CONCAT(phone_norm, '|', kana_norm), CONCAT(source, ':', source_id))
  )), 1, 12)) AS customer_id,
  kana_norm,
  phone_norm,
  registered_on
FROM accounts;
