-- 未解決の隔離：どのファイルの何行目が、なぜ
SELECT
  REPLACE(_file, "gs://mihon-supplier-inbox/", "") AS file,
  _row AS row_no,
  reason
FROM `mihon-dwh-dev.raw_supplier.quarantine`
WHERE resolved_at IS NULL
ORDER BY file, row_no
