-- スタイリスト・メニュー・シフト・ブロック（休憩など）・お客様・予約
CREATE TABLE stylists (
  id    text PRIMARY KEY,
  name  text NOT NULL,
  title text NOT NULL,
  sort  int  NOT NULL DEFAULT 0
);

CREATE TABLE menus (
  id      text PRIMARY KEY,
  name    text NOT NULL,
  minutes int  NOT NULL CHECK (minutes > 0),
  price   int  NOT NULL,
  sort    int  NOT NULL DEFAULT 0
);

CREATE TABLE shifts (
  stylist_id text NOT NULL REFERENCES stylists,
  work_date  date NOT NULL,
  start_time time NOT NULL,
  end_time   time NOT NULL,
  PRIMARY KEY (stylist_id, work_date)
);

-- 休憩・研修など、予約を入れない時間
CREATE TABLE blocks (
  id         serial PRIMARY KEY,
  stylist_id text NOT NULL REFERENCES stylists,
  starts_at  timestamptz NOT NULL,
  ends_at    timestamptz NOT NULL,
  reason     text NOT NULL
);

CREATE TABLE customers (
  id    serial PRIMARY KEY,
  name  text NOT NULL,
  phone text NOT NULL UNIQUE
);

-- 予約（取り消しは status で残す）
CREATE TABLE bookings (
  id          serial PRIMARY KEY,
  stylist_id  text NOT NULL REFERENCES stylists,
  menu_id     text NOT NULL REFERENCES menus,
  customer_id int  NOT NULL REFERENCES customers,
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  status      text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (starts_at < ends_at)
);
CREATE INDEX bookings_stylist_time ON bookings (stylist_id, starts_at);
