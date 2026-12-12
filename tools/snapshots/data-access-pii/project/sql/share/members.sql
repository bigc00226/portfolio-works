-- 分析用の会員：本人を特定できる値は出さない
CREATE OR REPLACE TABLE `mihon-dwh-dev.share.members` AS
SELECT
  t.member_key,  -- 乱数のトークン（元に戻せない）
  m.prefecture,
  DIV(m.birth_year, 10) * 10 AS birth_decade,
  DATE(m.created_at, 'Asia/Tokyo') AS registered_on
FROM `mihon-dwh-dev.raw_ec.members` AS m
JOIN `mihon-dwh-dev.pii.member_tokens` AS t USING (member_id);
