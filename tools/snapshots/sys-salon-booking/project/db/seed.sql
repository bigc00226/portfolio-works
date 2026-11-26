-- 開発用のデータ（スタイリスト・メニュー・11 月前半のシフトと休憩・11/5 の予約）。お客様は架空です
INSERT INTO stylists (id, name, title, sort) VALUES
  ('misaki', 'MISAKI', 'トップスタイリスト', 1),
  ('ryo',    'RYO',    'スタイリスト',       2),
  ('aoi',    'AOI',    'スタイリスト',       3);

INSERT INTO menus (id, name, minutes, price, sort) VALUES
  ('cut',       'カット',         60,  6600, 1),
  ('color',     'カラー',         90,  9900, 2),
  ('cut_color', 'カット＋カラー', 120, 14300, 3),
  ('perm',      'パーマ',         120, 13200, 4),
  ('treatment', 'トリートメント', 30,  4400, 5);

-- シフト：火曜は定休日、AOI は水曜も休み
INSERT INTO shifts (stylist_id, work_date, start_time, end_time)
SELECT s.id, d::date, s.st, s.en
  FROM generate_series(date '2026-11-02', date '2026-11-15', interval '1 day') AS d,
       (VALUES ('misaki', time '10:00', time '19:00'),
               ('ryo',    time '11:00', time '20:00'),
               ('aoi',    time '10:00', time '17:00')) AS s(id, st, en)
 WHERE extract(isodow FROM d) <> 2
   AND NOT (s.id = 'aoi' AND extract(isodow FROM d) = 3);

-- 休憩
INSERT INTO blocks (stylist_id, starts_at, ends_at, reason)
SELECT s.stylist_id, (s.work_date + b.st) AT TIME ZONE 'Asia/Tokyo', (s.work_date + b.en) AT TIME ZONE 'Asia/Tokyo', '休憩'
  FROM shifts s
  JOIN (VALUES ('misaki', time '13:00', time '14:00'),
               ('ryo',    time '14:00', time '15:00'),
               ('aoi',    time '12:30', time '13:30')) AS b(id, st, en) ON b.id = s.stylist_id;

INSERT INTO customers (name, phone) VALUES
  ('山口 真由', '090-1111-0001'), ('中村 彩', '090-1111-0002'), ('小林 健太', '090-1111-0003'),
  ('加藤 美穂', '090-1111-0004'), ('吉田 結', '090-1111-0005'), ('清水 拓海', '090-1111-0006');

INSERT INTO bookings (stylist_id, menu_id, customer_id, starts_at, ends_at) VALUES
  ('misaki', 'cut',       1, '2026-11-05 10:00+09', '2026-11-05 11:00+09'),
  ('misaki', 'cut_color', 2, '2026-11-05 16:30+09', '2026-11-05 18:30+09'),
  ('ryo',    'perm',      3, '2026-11-05 11:00+09', '2026-11-05 13:00+09'),
  ('ryo',    'cut',       4, '2026-11-05 15:30+09', '2026-11-05 16:30+09'),
  ('aoi',    'treatment', 5, '2026-11-05 10:30+09', '2026-11-05 11:00+09'),
  ('aoi',    'color',     6, '2026-11-05 14:00+09', '2026-11-05 15:30+09');
