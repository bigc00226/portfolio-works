-- 開発用データ（すべて架空）：スポット 8 か所・景品・11/1〜11/6 の参加者 180 人のスタンプ
INSERT INTO spots (id, code, name, lat, lng, radius_m) VALUES
  (1, 'S1', '駅前の観光案内所', 30.0000, 140.0000, 60),
  (2, 'S2', '足湯ひろば',       30.0021, 140.0034, 50),
  (3, 'S3', '湯けむり橋',       30.0040, 140.0071, 60),
  (4, 'S4', '共同浴場 一の湯',  30.0058, 140.0047, 50),
  (5, 'S5', '薬師堂',           30.0083, 140.0102, 70),
  (6, 'S6', '工房通り',         30.0035, 140.0128, 80),
  (7, 'S7', '河原の露天風呂',   29.9987, 140.0150, 80),
  (8, 'S8', '湯の山展望台',     30.0124, 140.0196, 100);

INSERT INTO prizes (id, name, cap) VALUES (1, 'みほん温泉 特産品セット', 30);

-- 参加者（ID は架空）と、人ごとに 1〜8 か所のスタンプ（時刻・誤差は架空、1 割は QR）
INSERT INTO users (id, created_at)
SELECT 'U-demo-' || lpad(i::text, 4, '0'), timestamptz '2026-11-01 09:00+09' + (i % 6) * interval '1 day'
  FROM generate_series(1, 180) AS i;

INSERT INTO stamps (user_id, spot_id, method, accuracy, stamped_at)
SELECT 'U-demo-' || lpad(i::text, 4, '0'), s,
       CASE WHEN abs(hashtext(i || '-' || s)) % 10 = 0 THEN 'qr' ELSE 'gps' END,
       CASE WHEN abs(hashtext(i || '-' || s)) % 10 = 0 THEN NULL ELSE 5 + abs(hashtext(s || '/' || i)) % 30 END,
       timestamptz '2026-11-01 09:30+09' + (i % 6) * interval '1 day' + s * interval '25 minutes'
         + (abs(hashtext(i::text)) % 120) * interval '1 minute'
  FROM generate_series(1, 180) AS i
  CROSS JOIN generate_series(1, 8) AS s
 WHERE s <= 1 + abs(hashtext('n' || i)) % 8;

-- 8 か所そろった人の応募（当選は 3 割・架空）
INSERT INTO entries (user_id, prize_id, drawn_at)
SELECT user_id, CASE WHEN abs(hashtext('w' || user_id)) % 10 < 3 THEN 1 END, max(stamped_at) + interval '5 minutes'
  FROM stamps GROUP BY user_id HAVING count(*) = 8;
UPDATE prizes SET won = (SELECT count(*) FROM entries WHERE prize_id = 1) WHERE id = 1;
