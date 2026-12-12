-- 受注番号で突き合わせ、新しい更新だけを反映し、ない受注は追加する（再実行しても二重にならない）
MERGE `mihon-dwh-dev.raw_ec.orders` AS t
USING `mihon-dwh-dev.raw_ec.orders_stage` AS s
ON t.order_id = s.order_id
WHEN MATCHED AND s.updated_at > t.updated_at THEN
  UPDATE SET status = s.status, total_amount = s.total_amount, updated_at = s.updated_at
WHEN NOT MATCHED THEN
  INSERT (order_id, member_id, status, total_amount, ordered_at, updated_at)
  VALUES (s.order_id, s.member_id, s.status, s.total_amount, s.ordered_at, s.updated_at);
