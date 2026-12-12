-- ファイルごとの行数：取り込んだ行と、未解決の隔離
WITH loaded AS (
  SELECT _file, COUNT(*) AS loaded FROM `mihon-dwh-dev.raw_supplier.asn` GROUP BY _file
),
held AS (
  SELECT _file, COUNTIF(resolved_at IS NULL) AS quarantined FROM `mihon-dwh-dev.raw_supplier.quarantine` GROUP BY _file
)
SELECT
  REPLACE(_file, "gs://mihon-supplier-inbox/", "") AS file,
  IFNULL(loaded, 0) AS loaded,
  IFNULL(quarantined, 0) AS quarantined
FROM loaded FULL JOIN held USING (_file)
ORDER BY file
