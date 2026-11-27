-- 加盟店（店舗を運営する会社）
CREATE TABLE franchisees (
  id   integer PRIMARY KEY,
  name text NOT NULL
);

-- 利用者：本部（hq）・SV（sv）・オーナー（owner）・店長（manager）
CREATE TABLE users (
  id            integer PRIMARY KEY,
  login         text NOT NULL UNIQUE,
  name          text NOT NULL,
  role          text NOT NULL CHECK (role IN ('hq', 'sv', 'owner', 'manager')),
  franchisee_id integer REFERENCES franchisees,  -- オーナー・店長の会社
  store_id      integer                         -- 店長の店
);

CREATE TABLE stores (
  id            integer PRIMARY KEY,
  code          text NOT NULL UNIQUE,
  name          text NOT NULL,
  franchisee_id integer NOT NULL REFERENCES franchisees,
  sv_id         integer REFERENCES users,       -- 担当の SV
  opened_on     date NOT NULL
);

-- 日報：店舗 × 営業日に 1 件（税抜売上・客数）
CREATE TABLE daily_reports (
  id            serial PRIMARY KEY,
  store_id      integer NOT NULL REFERENCES stores,
  business_date date NOT NULL,
  net_sales     integer NOT NULL CHECK (net_sales >= 0),
  customers     integer NOT NULL CHECK (customers >= 0),
  note          text,
  submitted_by  integer REFERENCES users,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, business_date)
);

-- 月次の締め：店舗 × 月（確定した売上とロイヤリティ）
CREATE TABLE monthly_closes (
  store_id        integer NOT NULL REFERENCES stores,
  month           text NOT NULL,                -- 'YYYY-MM'
  net_sales       integer NOT NULL,
  royalty         integer NOT NULL,
  minimum_applied boolean NOT NULL,
  closed_by       integer NOT NULL REFERENCES users,
  closed_at       timestamptz NOT NULL,
  PRIMARY KEY (store_id, month)
);

-- 請求書：加盟店 × 月（明細は店舗ごとのロイヤリティ）
CREATE TABLE invoices (
  id              serial PRIMARY KEY,
  number          text NOT NULL UNIQUE,
  month           text NOT NULL,
  franchisee_id   integer NOT NULL REFERENCES franchisees,
  franchisee_name text NOT NULL,
  lines           jsonb NOT NULL,
  subtotal        integer NOT NULL,
  tax             integer NOT NULL,
  total           integer NOT NULL,
  issued_at       timestamptz NOT NULL,
  UNIQUE (franchisee_id, month)
);

-- 行レベルセキュリティ（RLS）------------------------------------------------
-- 誰が問い合わせているかは、アプリがトランザクションごとに set_config('app.…') で渡す
CREATE FUNCTION app_role() RETURNS text LANGUAGE sql STABLE
  AS $$ SELECT current_setting('app.role', true) $$;
CREATE FUNCTION app_id(key text) RETURNS integer LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.' || key, true), '')::integer $$;

ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
CREATE POLICY stores_visible ON stores FOR SELECT USING (
  CASE app_role()
    WHEN 'hq'      THEN true
    WHEN 'sv'      THEN sv_id = app_id('user_id')
    WHEN 'owner'   THEN franchisee_id = app_id('franchisee_id')
    WHEN 'manager' THEN id = app_id('store_id')
    ELSE false
  END);

-- 加盟店・日報・締めは「見える店舗」の分だけ（stores の RLS がそのままかかる）
ALTER TABLE franchisees ENABLE ROW LEVEL SECURITY;
CREATE POLICY franchisees_visible ON franchisees FOR SELECT
  USING (id IN (SELECT franchisee_id FROM stores));

ALTER TABLE daily_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY reports_visible ON daily_reports FOR SELECT
  USING (store_id IN (SELECT id FROM stores));
CREATE POLICY reports_insert ON daily_reports FOR INSERT
  WITH CHECK (app_role() = 'manager' AND store_id = app_id('store_id'));
CREATE POLICY reports_update ON daily_reports FOR UPDATE
  USING (app_role() = 'manager' AND store_id = app_id('store_id'));

ALTER TABLE monthly_closes ENABLE ROW LEVEL SECURITY;
CREATE POLICY closes_visible ON monthly_closes FOR SELECT
  USING (store_id IN (SELECT id FROM stores));
CREATE POLICY closes_insert ON monthly_closes FOR INSERT
  WITH CHECK (app_role() = 'hq');

-- 請求書は本部と、その加盟店のオーナーだけ
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY invoices_visible ON invoices FOR SELECT
  USING (app_role() = 'hq' OR (app_role() = 'owner' AND franchisee_id = app_id('franchisee_id')));
CREATE POLICY invoices_insert ON invoices FOR INSERT
  WITH CHECK (app_role() = 'hq');
