-- 同じスポットのスタンプは 1 人 1 個（二度押し・通信の再送でも増やさない）
DELETE FROM stamps a USING stamps b
 WHERE a.user_id = b.user_id AND a.spot_id = b.spot_id AND a.id > b.id;
ALTER TABLE stamps ADD CONSTRAINT stamps_once UNIQUE (user_id, spot_id);
