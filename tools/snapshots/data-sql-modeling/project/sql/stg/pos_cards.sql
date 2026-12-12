-- 店舗の会員カード：電話番号・カナ氏名を EC と同じ形に、発行日を DATE に
CREATE OR REPLACE TABLE `mihon-dwh-dev.stg.pos_cards` AS
SELECT
  card_no,
  store_code,
  REGEXP_REPLACE(NORMALIZE(name_kana, NFKC), r'\s', '') AS kana_norm,  -- 半角カナ・全角スペース
  REGEXP_REPLACE(NORMALIZE(phone, NFKC), r'[^0-9]', '') AS phone_norm,  -- 全角・長音・括弧・空白
  COALESCE(
    SAFE.PARSE_DATE('%Y-%m-%d', issued_on),  -- 新しいレジ
    SAFE.PARSE_DATE('%Y/%m/%d', issued_on),  -- 古いレジ
    SAFE.PARSE_DATE('%Y%m%d', issued_on)  -- 本部の再発行
  ) AS registered_on
FROM `mihon-dwh-dev.raw_pos.cards`;
