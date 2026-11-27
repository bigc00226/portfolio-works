package com.example.edi.batch;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.batch.core.listener.SkipListener;
import org.springframework.batch.infrastructure.item.file.FlatFileParseException;
import org.springframework.jdbc.core.JdbcTemplate;

import com.example.edi.order.OrderLine;
import com.example.edi.order.RawOrderLine;
import com.example.edi.order.RejectedLineException;

/** 飛ばした行をエラー行として記録する（形式の誤り・確認でのエラー・登録済みの発注） */
public class ErrorRowListener implements SkipListener<RawOrderLine, OrderLine> {

    private static final Logger log = LoggerFactory.getLogger(ErrorRowListener.class);

    private final JdbcTemplate jdbc;
    private final long fileId;

    public ErrorRowListener(JdbcTemplate jdbc, long fileId) {
        this.jdbc = jdbc;
        this.fileId = fileId;
    }

    @Override
    public void onSkipInRead(Throwable t) {
        if (t instanceof FlatFileParseException e) {
            Throwable cause = e.getCause() != null ? e.getCause() : e;
            save(e.getLineNumber(), null, null, "E00", "形式の誤り：" + cause.getMessage(), e.getInput());
        }
    }

    @Override
    public void onSkipInProcess(RawOrderLine item, Throwable t) {
        String code = t instanceof RejectedLineException r ? r.code() : "E99";
        save(item.recordNo(), item.orderNo(), item.lineNo(), code, t.getMessage(), null);
    }

    @Override
    public void onSkipInWrite(OrderLine item, Throwable t) {
        save(item.recordNo(), item.orderNo(), item.lineNo(), "E06", "登録済みの発注です（同じ発注番号・行番号）", null);
    }

    private void save(int recordNo, String orderNo, Integer lineNo, String code, String message, String raw) {
        jdbc.update("""
                INSERT INTO import_errors (file_id, record_no, order_no, line_no, code, message, raw)
                VALUES (?, ?, ?, ?, ?, ?, ?)""", fileId, recordNo, orderNo, lineNo, code, message, raw);
        log.warn("エラー行 {}行目：{} {}", recordNo, code, message);
    }
}
