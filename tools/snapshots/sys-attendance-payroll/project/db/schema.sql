-- 勤怠・給与計算（介護事業所）

CREATE TABLE staff (
  id          text PRIMARY KEY,              -- 職員番号
  name        text NOT NULL,
  employment  text NOT NULL CHECK (employment IN ('正職員', 'パート')),
  hourly      integer NOT NULL               -- 割増賃金の基礎となる 1 時間あたりの賃金（円）
);

-- シフト表（法休 = 法定休日。週に 1 日・週は日曜始まり）
CREATE TABLE schedules (
  staff_id  text NOT NULL REFERENCES staff (id),
  day       date NOT NULL,
  shift     text NOT NULL CHECK (shift IN ('早番', '日勤', '遅番', '夜勤', '明け', '短時間', '休', '法休')),
  PRIMARY KEY (staff_id, day)
);

-- 打刻（タイムレコーダーから）
CREATE TABLE punches (
  id        bigserial PRIMARY KEY,
  staff_id  text NOT NULL REFERENCES staff (id),
  at        timestamp NOT NULL,              -- 日本時間
  kind      text NOT NULL CHECK (kind IN ('出勤', '休憩入', '休憩戻', '退勤'))
);
CREATE INDEX punches_staff_at ON punches (staff_id, at);

-- 締めた月の実績（36 協定の判定用・分）
CREATE TABLE monthly_records (
  staff_id      text NOT NULL REFERENCES staff (id),
  month         text NOT NULL,               -- YYYY-MM
  overtime_min  integer NOT NULL,            -- 法定時間外
  holiday_min   integer NOT NULL,            -- 法定休日の労働
  PRIMARY KEY (staff_id, month)
);
