-- 締めた月の日報は変更できない（アプリからでも SQL からでも）
CREATE FUNCTION reject_closed_month() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT FROM monthly_closes
              WHERE store_id = NEW.store_id AND month = to_char(NEW.business_date, 'YYYY-MM')) THEN
    RAISE EXCEPTION '% は締め済みのため、日報を変更できません', to_char(NEW.business_date, 'YYYY-MM')
      USING ERRCODE = 'FC001';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER daily_reports_closed_month BEFORE INSERT OR UPDATE ON daily_reports
  FOR EACH ROW EXECUTE FUNCTION reject_closed_month();
