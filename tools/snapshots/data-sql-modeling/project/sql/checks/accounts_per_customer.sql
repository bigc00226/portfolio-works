-- 名寄せの確認：顧客 ID ごとのアカウント（EC の会員・店舗のカード）の数
SELECT accounts, COUNT(*) AS customers
FROM (
  SELECT customer_id, COUNT(*) AS accounts
  FROM `mihon-dwh-dev.int.customer_map`
  GROUP BY customer_id
)
GROUP BY accounts
ORDER BY accounts;
