-- 設備モニタリング

-- センサーの測定値（同じ設備・センサー・時刻は 1 件だけ。MQTT の再送で重複しない）
CREATE TABLE IF NOT EXISTS readings (
  machine text NOT NULL,
  sensor text NOT NULL,              -- vib（振動）・temp（温度）・cur（電流）
  ts timestamptz NOT NULL,
  value real NOT NULL,
  PRIMARY KEY (machine, sensor, ts)
);

-- 警報（発生・復旧）
CREATE TABLE IF NOT EXISTS alerts (
  id serial PRIMARY KEY,
  machine text NOT NULL,
  sensor text NOT NULL,
  kind text NOT NULL,                -- spike（急な変化）・drift（ゆっくりした変化）
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  peak real NOT NULL
);
