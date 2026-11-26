-- 申請の版：処理のたびに増やし、読んだときと違えば処理しない（楽観的ロック）
ALTER TABLE requests ADD COLUMN version integer NOT NULL DEFAULT 0;
