-- 公演
CREATE TABLE events (
  id        integer PRIMARY KEY,
  name      text NOT NULL,
  venue     text NOT NULL,
  starts_at timestamptz NOT NULL
);

-- 席種：指定席（reserved）は席ごと、自由席（free）は枚数だけ
CREATE TABLE seat_classes (
  id       integer PRIMARY KEY,
  event_id integer NOT NULL REFERENCES events,
  code     text NOT NULL,
  name     text NOT NULL,
  kind     text NOT NULL CHECK (kind IN ('reserved', 'free')),
  price    integer NOT NULL,                                     -- 税込（円）
  capacity integer NOT NULL,
  taken    integer NOT NULL DEFAULT 0 CHECK (taken BETWEEN 0 AND capacity),  -- 仮押さえ中 ＋ 購入済み
  UNIQUE (event_id, code)
);

-- 指定席：1 席 1 行（hold_id ＝ その席を押さえている仮押さえ）
CREATE TABLE seats (
  id        integer PRIMARY KEY,
  class_id  integer NOT NULL REFERENCES seat_classes,
  row_label text NOT NULL,
  num       integer NOT NULL,
  hold_id   bigint,
  UNIQUE (class_id, row_label, num)
);

-- 仮押さえ（10 分）→ 支払い → 確定
CREATE TABLE holds (
  id         bigserial PRIMARY KEY,
  buyer_id   text NOT NULL,
  class_id   integer NOT NULL REFERENCES seat_classes,
  qty        integer NOT NULL CHECK (qty BETWEEN 1 AND 4),
  amount     integer NOT NULL,                                 -- 税込（円）
  status     text NOT NULL DEFAULT 'held' CHECK (status IN ('held', 'paid', 'expired')),
  idem_key   text NOT NULL,                                    -- Idempotency-Key
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  paid_at    timestamptz,
  payment_id text,                                             -- 決済代行の支払い ID
  UNIQUE (buyer_id, idem_key)
);
CREATE INDEX holds_buyer ON holds (buyer_id);
CREATE INDEX holds_expiry ON holds (expires_at) WHERE status = 'held';

-- 発券したチケット（入場用の番号）
CREATE TABLE tickets (
  id      bigserial PRIMARY KEY,
  hold_id bigint NOT NULL REFERENCES holds,
  seat_id integer REFERENCES seats,                            -- 自由席は NULL
  code    text NOT NULL UNIQUE
);
CREATE INDEX tickets_hold ON tickets (hold_id);
