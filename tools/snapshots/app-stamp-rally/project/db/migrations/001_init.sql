-- スポット（架空の温泉街。座標は実在の場所を指さないよう、海の上の架空の座標）
CREATE TABLE spots (
  id       integer PRIMARY KEY,
  code     text NOT NULL UNIQUE,
  name     text NOT NULL,
  lat      double precision NOT NULL,
  lng      double precision NOT NULL,
  radius_m integer NOT NULL              -- チェックインできる半径
);

-- LINE の利用者（LIFF の userId）
CREATE TABLE users (
  id           text PRIMARY KEY,
  display_name text NOT NULL DEFAULT '',
  created_at   timestamptz NOT NULL
);

-- スタンプ
CREATE TABLE stamps (
  id         serial PRIMARY KEY,
  user_id    text NOT NULL REFERENCES users,
  spot_id    integer NOT NULL REFERENCES spots,
  method     text NOT NULL CHECK (method IN ('gps', 'qr')),
  lat        double precision,
  lng        double precision,
  accuracy   double precision,           -- 位置の誤差（m）
  stamped_at timestamptz NOT NULL
);

-- 景品（当選数の上限つき）
CREATE TABLE prizes (
  id   integer PRIMARY KEY,
  name text NOT NULL,
  cap  integer NOT NULL,
  won  integer NOT NULL DEFAULT 0
);

-- 抽選の応募（1 人 1 回）
CREATE TABLE entries (
  user_id  text PRIMARY KEY REFERENCES users,
  prize_id integer REFERENCES prizes,
  drawn_at timestamptz NOT NULL
);
