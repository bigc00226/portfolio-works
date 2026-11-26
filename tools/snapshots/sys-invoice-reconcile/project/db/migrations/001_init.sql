-- 得意先・過去の振込名義・請求・入金・消込（金額はすべて円・整数）
CREATE TABLE customers (
  id   text PRIMARY KEY,   -- 得意先コード
  name text NOT NULL,      -- 正式名称
  kana text NOT NULL       -- 名称のカナ（法人格なし）
);

-- 過去の入金で確かめた振込名義（親会社・経理代行など、名称と違う名義）
CREATE TABLE payer_aliases (
  payer       text PRIMARY KEY,   -- 照合用にそろえた振込依頼人名
  customer_id text NOT NULL REFERENCES customers
);

CREATE TABLE invoices (
  id          text PRIMARY KEY,   -- 請求書番号
  customer_id text NOT NULL REFERENCES customers,
  issued_on   date NOT NULL,
  due_on      date NOT NULL,      -- 支払期日
  amount      integer NOT NULL CHECK (amount > 0),   -- 請求額（税込）
  paid        integer NOT NULL DEFAULT 0,            -- 消し込んだ額
  CHECK (paid BETWEEN 0 AND amount)
);

-- 振込入金通知の明細（1 件 = 1 行）
CREATE TABLE deposits (
  id          serial PRIMARY KEY,
  ref         text NOT NULL,            -- 照会番号
  booked_on   date NOT NULL,            -- 勘定日
  amount      integer NOT NULL CHECK (amount > 0),
  payer_raw   text NOT NULL,            -- 振込依頼人名（銀行の表記のまま）
  payer       text NOT NULL,            -- 照合用にそろえた名義
  customer_id text REFERENCES customers,
  status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'matched', 'review', 'unmatched')),
  note        text,
  options     jsonb,                    -- 確認に回したときの消込の案
  fee         integer NOT NULL DEFAULT 0,   -- 差し引かれた振込手数料
  excess      integer NOT NULL DEFAULT 0,   -- 過入金（前受金）
  UNIQUE (booked_on, ref)
);

CREATE TABLE allocations (
  deposit_id integer NOT NULL REFERENCES deposits,
  invoice_id text NOT NULL REFERENCES invoices,
  amount     integer NOT NULL CHECK (amount > 0),
  PRIMARY KEY (deposit_id, invoice_id)
);
