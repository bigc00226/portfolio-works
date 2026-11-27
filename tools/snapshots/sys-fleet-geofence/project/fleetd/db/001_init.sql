-- 敷地（ジオフェンス）：GeoJSON の Polygon（座標は [経度, 緯度]）
CREATE TABLE sites (
  id      integer PRIMARY KEY,
  name    text NOT NULL,
  kind    text NOT NULL,                 -- 営業所・資材置き場・現場・積み込み場
  polygon jsonb NOT NULL
);

-- 車両（端末）
CREATE TABLE vehicles (
  device text PRIMARY KEY,
  name   text NOT NULL
);

-- 届いた位置（すべて記録する。遅れて届いたものも）
CREATE TABLE pings (
  id          bigserial PRIMARY KEY,
  device      text NOT NULL REFERENCES vehicles,
  ts          timestamptz NOT NULL,      -- 端末の時刻
  lat         double precision NOT NULL, -- 緯度
  lng         double precision NOT NULL, -- 経度
  via         text NOT NULL,             -- ws（1 件ずつ）・batch（まとめて）
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pings_device_ts ON pings (device, ts);

-- 入場・退場（退場のときは滞在時間）
CREATE TABLE fence_events (
  id      bigserial PRIMARY KEY,
  device  text NOT NULL REFERENCES vehicles,
  site_id integer NOT NULL REFERENCES sites,
  kind    text NOT NULL CHECK (kind IN ('enter', 'exit')),
  ts      timestamptz NOT NULL,
  dwell_s integer
);
