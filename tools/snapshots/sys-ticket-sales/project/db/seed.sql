-- 開発用データ（架空の公演）
INSERT INTO events VALUES (1, '冬のアコースティックライブ 2026', 'みほん市民ホール', '2026-12-19 18:00+09');

INSERT INTO seat_classes (id, event_id, code, name, kind, price, capacity) VALUES
  (1, 1, 'S', 'S席', 'reserved', 7800, 120),
  (2, 1, 'A', 'A席', 'reserved', 5800, 80),
  (3, 1, 'F', '自由席', 'free', 4500, 100);

-- 指定席：S席は A〜F 列、A席は G〜J 列（1 列 20 席）
INSERT INTO seats (id, class_id, row_label, num)
SELECT row_number() OVER (ORDER BY r.ord, n.num), CASE WHEN r.ord <= 6 THEN 1 ELSE 2 END, r.label, n.num
  FROM unnest(ARRAY['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']) WITH ORDINALITY AS r(label, ord)
 CROSS JOIN generate_series(1, 20) AS n(num);
