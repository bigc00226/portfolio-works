-- 月ごとの見積：件数・金額・受注率（営業の月次の会議用）
SELECT
  FORMAT_DATE('%Y-%m', quote_date) AS month,
  COUNT(*) AS quotes,
  SUM(total) AS amount,
  ROUND(COUNTIF(status = '受注') / COUNT(*), 3) AS win_rate
FROM `mihon-dwh-dev.filemaker_raw.quotes`
GROUP BY month
ORDER BY month
