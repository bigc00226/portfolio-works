-- 在庫・発注管理（食品卸・業務用食材）

CREATE TABLE suppliers (
  id         text PRIMARY KEY,                -- 仕入先コード
  name       text NOT NULL,
  lead_days  integer NOT NULL                 -- リードタイム（営業日）
);

CREATE TABLE items (
  sku              text PRIMARY KEY,
  name             text NOT NULL,
  storage          text NOT NULL CHECK (storage IN ('冷蔵', '冷凍', '常温')),
  unit             text NOT NULL,             -- 在庫・出荷の単位（本・袋・パック）
  case_qty         integer NOT NULL,          -- 入数（1 ケースあたり）
  case_cost        integer NOT NULL,          -- 仕入単価（円／ケース・税抜）
  min_remain_days  integer NOT NULL,          -- 得意先へ出せる最低残存日数
  supplier_id      text NOT NULL REFERENCES suppliers (id)
);

CREATE TABLE lots (
  lot_no       text PRIMARY KEY,
  sku          text NOT NULL REFERENCES items (sku),
  qty          integer NOT NULL CHECK (qty >= 0),
  mfg_date     date NOT NULL,                 -- 製造日
  best_before  date NOT NULL                  -- 賞味期限
);

CREATE TABLE shipments (
  id         bigserial PRIMARY KEY,
  sku        text NOT NULL REFERENCES items (sku),
  ship_date  date NOT NULL,
  qty        integer NOT NULL
);
CREATE INDEX shipments_sku_date ON shipments (sku, ship_date);

CREATE TABLE purchase_orders (
  po_no         text PRIMARY KEY,             -- PO-YYYYMMDD-連番
  supplier_id   text NOT NULL REFERENCES suppliers (id),
  order_date    date NOT NULL,
  arrival_date  date NOT NULL,                -- 納品予定日
  status        text NOT NULL DEFAULT '発注済',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE purchase_order_lines (
  po_no      text NOT NULL REFERENCES purchase_orders (po_no),
  line_no    integer NOT NULL,
  sku        text NOT NULL REFERENCES items (sku),
  cases      integer NOT NULL CHECK (cases > 0),
  case_cost  integer NOT NULL,
  PRIMARY KEY (po_no, line_no)
);
