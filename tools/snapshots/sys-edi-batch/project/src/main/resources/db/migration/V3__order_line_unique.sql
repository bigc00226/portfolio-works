-- 同じ取引先の同じ発注番号・行番号は 1 行だけ（再実行や、同じ発注の送り直しで二重に登録しない）
ALTER TABLE order_lines ADD CONSTRAINT order_lines_order_key UNIQUE (partner_code, order_no, line_no);
