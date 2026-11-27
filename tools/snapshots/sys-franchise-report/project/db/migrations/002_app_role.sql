-- アプリ用のロール：テーブルの所有者でもスーパーユーザーでもない → RLS がかかる
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'fc_app') THEN
    CREATE ROLE fc_app NOLOGIN NOBYPASSRLS;
  END IF;
END $$;
GRANT USAGE ON SCHEMA public TO fc_app;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO fc_app;
GRANT INSERT, UPDATE ON daily_reports, monthly_closes, invoices TO fc_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO fc_app;

-- テーブルの所有者で動いても RLS をかける
ALTER TABLE stores FORCE ROW LEVEL SECURITY;
ALTER TABLE franchisees FORCE ROW LEVEL SECURITY;
ALTER TABLE daily_reports FORCE ROW LEVEL SECURITY;
ALTER TABLE monthly_closes FORCE ROW LEVEL SECURITY;
ALTER TABLE invoices FORCE ROW LEVEL SECURITY;
