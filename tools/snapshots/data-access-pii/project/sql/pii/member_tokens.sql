-- 会員ごとの乱数のトークン（分析用の鍵）。新しい会員にだけ作り、作ったトークンは変えない
CREATE TABLE IF NOT EXISTS `mihon-dwh-dev.pii.member_tokens` (
  member_id STRING NOT NULL,
  member_key STRING NOT NULL
);
INSERT INTO `mihon-dwh-dev.pii.member_tokens` (member_id, member_key)
SELECT member_id, GENERATE_UUID()
FROM `mihon-dwh-dev.raw_ec.members`
WHERE member_id NOT IN (SELECT member_id FROM `mihon-dwh-dev.pii.member_tokens`);
