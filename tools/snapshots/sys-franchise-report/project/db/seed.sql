-- 開発用データ（すべて架空）：「からあげ みほん」の加盟店 3 社・12 店と、10/1〜11/2 の日報
INSERT INTO franchisees (id, name) VALUES
  (1, '株式会社みほんフーズ'),
  (2, '有限会社ためし屋'),
  (3, '合同会社ひながた');

INSERT INTO users (id, login, name, role, franchisee_id, store_id) VALUES
  (1, 'mori',      '森',   'hq',      NULL, NULL),  -- 本部（経理）
  (2, 'tanaka',    '田中', 'sv',      NULL, NULL),  -- SV（北エリア）
  (3, 'kobayashi', '小林', 'sv',      NULL, NULL),  -- SV（南エリア）
  (4, 'aoki',      '青木', 'owner',   1,    NULL),  -- みほんフーズ
  (5, 'ishii',     '石井', 'owner',   2,    NULL),  -- ためし屋
  (6, 'ueda',      '上田', 'owner',   3,    NULL),  -- ひながた
  (7, 'nakamura',  '中村', 'manager', 1,    1),     -- 北町店の店長
  (8, 'nishimura', '西村', 'manager', 2,    8);     -- 港店の店長

INSERT INTO stores (id, code, name, franchisee_id, sv_id, opened_on) VALUES
  (1,  'S01', '北町店',     1, 2, '2022-04-01'),
  (2,  'S02', '駅前店',     1, 2, '2022-09-01'),
  (3,  'S03', '中央店',     1, 2, '2023-03-01'),
  (4,  'S04', '本町店',     1, 3, '2024-02-01'),
  (5,  'S05', '丘の上店',   1, 3, '2026-10-16'),  -- 10/16 開店
  (6,  'S06', '南口店',     2, 3, '2022-06-01'),
  (7,  'S07', 'みほん町店', 2, 3, '2023-07-01'),
  (8,  'S08', '港店',       2, 3, '2024-05-01'),
  (9,  'S09', '川べり店',   2, 2, '2025-01-15'),
  (10, 'S10', '東店',       3, 2, '2023-11-01'),
  (11, 'S11', '西店',       3, 3, '2024-08-01'),
  (12, 'S12', '新町店',     3, 2, '2025-04-01');

-- 日報：店ごとの基準 × 曜日（金・土・日は多め）× ばらつき（店コードと日付のハッシュ）、10 円単位
INSERT INTO daily_reports (store_id, business_date, net_sales, customers, updated_at)
SELECT s.id, d::date, x.sales, round(x.sales / b.ticket::numeric)::int,
       (d::date + time '22:30') AT TIME ZONE 'Asia/Tokyo'
  FROM (VALUES (1, 112000, 860), (2, 135000, 820), (3, 98000, 880), (4, 87000, 850),
               (5, 52000, 900), (6, 121000, 840), (7, 54000, 870), (8, 93000, 890),
               (9, 79000, 860), (10, 102000, 850), (11, 88000, 830), (12, 66000, 880)) AS b(store_id, base, ticket)
  JOIN stores s ON s.id = b.store_id
  CROSS JOIN generate_series(date '2026-10-01', date '2026-11-02', interval '1 day') AS d
  CROSS JOIN LATERAL (
    SELECT (b.base * CASE extract(isodow FROM d) WHEN 5 THEN 1.2 WHEN 6 THEN 1.45 WHEN 7 THEN 1.3 ELSE 1 END
            * (0.88 + (abs(hashtext(s.code || d::date::text)) % 25) / 100.0) / 10)::int * 10 AS sales
  ) AS x
 WHERE d::date >= s.opened_on;
