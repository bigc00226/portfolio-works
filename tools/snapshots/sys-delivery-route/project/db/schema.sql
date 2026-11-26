-- 配車計画（ネットスーパーの夕方便）

-- 道路網：交差点と届け先（地図の左上からの m）、そのあいだの道
CREATE TABLE nodes (
  id integer PRIMARY KEY,
  x real NOT NULL,
  y real NOT NULL
);

CREATE TABLE roads (
  id integer PRIMARY KEY,
  a integer NOT NULL REFERENCES nodes,
  b integer NOT NULL REFERENCES nodes,
  length real NOT NULL,                                   -- m
  kind text NOT NULL CHECK (kind IN ('main', 'street')),  -- 幹線・生活道路
  oneway boolean NOT NULL DEFAULT false,                  -- true なら a → b だけ
  name text
);

-- 地図に描くもの（川・公園・線路・駅）
CREATE TABLE map_features (
  id serial PRIMARY KEY,
  kind text NOT NULL,
  name text NOT NULL,
  points jsonb NOT NULL
);

CREATE TABLE depot (
  node integer NOT NULL REFERENCES nodes,
  name text NOT NULL
);

-- 軽バン：積めるコンテナの数・出発できる時刻・戻る期限・今の配車で受け持っている町
CREATE TABLE vehicles (
  id text PRIMARY KEY,
  name text NOT NULL,
  capacity integer NOT NULL,
  start_at time NOT NULL,
  end_at time NOT NULL,
  areas text[] NOT NULL
);

-- 注文（届け先・時間指定・コンテナの数）
CREATE TABLE orders (
  id text PRIMARY KEY,
  day date NOT NULL,
  node integer NOT NULL REFERENCES nodes,
  area text NOT NULL,
  address text NOT NULL,
  window_from time NOT NULL,
  window_to time NOT NULL,
  containers integer NOT NULL CHECK (containers > 0)
);
CREATE INDEX orders_day ON orders (day);
