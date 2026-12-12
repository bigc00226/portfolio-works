-- 名寄せの確認：アプリでカードを連携した（本人が確かめた）のに、顧客 ID が分かれた組
-- 店舗のカードと EC の会員の、カナ氏名と電話番号の書き方を並べる
SELECT
  c.store_code,
  c.name_kana AS card_kana,
  m.name_kana AS ec_kana,
  c.phone AS card_phone,
  m.phone AS ec_phone
FROM `mihon-dwh-dev.raw_ec.card_links` AS l
JOIN `mihon-dwh-dev.int.customer_map` AS p ON p.source = 'POS' AND p.source_id = l.card_no
JOIN `mihon-dwh-dev.int.customer_map` AS e ON e.source = 'EC' AND e.source_id = l.member_id
JOIN `mihon-dwh-dev.raw_pos.cards` AS c ON c.card_no = l.card_no
JOIN `mihon-dwh-dev.raw_ec.members` AS m ON m.member_id = l.member_id
WHERE p.customer_id != e.customer_id
ORDER BY l.card_no
LIMIT 12;
