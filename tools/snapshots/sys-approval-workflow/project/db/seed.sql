-- 開発用データ：サンプル精工（架空）の組織と不在
INSERT INTO departments (id, name) VALUES
  ('sales', '営業部'),
  ('admin', '管理部');
INSERT INTO sections (id, dept_id, name) VALUES
  ('sales1', 'sales', '第一営業課'),
  ('acct', 'admin', '経理課'),
  ('legal', 'admin', '法務課');
INSERT INTO users (id, name, title, role, dept_id, section_id, sort) VALUES
  ('nakamura', '中村', '担当', 'staff', 'sales', 'sales1', 1),
  ('yamada', '山田', '課長', 'chief', 'sales', 'sales1', 2),
  ('kato', '加藤', '次長', 'deputy_head', 'sales', NULL, 3),
  ('sato', '佐藤', '部長', 'head', 'sales', NULL, 4),
  ('suzuki', '鈴木', '経理課', 'accounting', 'admin', 'acct', 5),
  ('takahashi', '高橋', '法務課', 'legal', 'admin', 'legal', 6),
  ('tanaka', '田中', '取締役', 'director', NULL, NULL, 7);
-- 佐藤部長は 11/9〜11/13 出張：その間は加藤次長が代理
INSERT INTO absences (user_id, starts_on, ends_on, deputy_id, reason) VALUES
  ('sato', '2026-11-09', '2026-11-13', 'kato', '出張（福岡）');
