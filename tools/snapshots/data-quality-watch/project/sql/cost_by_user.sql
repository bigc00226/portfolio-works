-- 利用者ごと・日ごと（日本時間）のクエリの量。INFORMATION_SCHEMA.JOBS は、このプロジェクトのジョブの履歴
SELECT
  user_email,
  DATE(creation_time, "Asia/Tokyo") AS day,
  COUNT(*) AS jobs,
  SUM(total_bytes_billed) AS bytes_billed
FROM `region-asia-northeast1`.INFORMATION_SCHEMA.JOBS
WHERE creation_time >= TIMESTAMP(@since, "Asia/Tokyo")
  AND creation_time < TIMESTAMP(DATE_ADD(@day, INTERVAL 1 DAY), "Asia/Tokyo")
  AND job_type = "QUERY"
  AND statement_type != "SCRIPT"  -- 親のスクリプトの行は、子のジョブの合計（足すと二重になる）
GROUP BY user_email, day
