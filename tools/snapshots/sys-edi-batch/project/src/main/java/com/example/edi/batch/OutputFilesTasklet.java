package com.example.edi.batch;

import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.batch.core.scope.context.ChunkContext;
import org.springframework.batch.core.step.StepContribution;
import org.springframework.batch.core.step.tasklet.Tasklet;
import org.springframework.batch.infrastructure.repeat.RepeatStatus;
import org.springframework.jdbc.core.JdbcTemplate;

import com.example.edi.order.MasterData.Partner;

/** 取引先に返す受注確認（出荷予定）のファイルと、社内向けのエラー行のレポート */
public class OutputFilesTasklet implements Tasklet {

    private static final Logger log = LoggerFactory.getLogger(OutputFilesTasklet.class);

    record Ack(int recordNo, String orderNo, int lineNo, String result, LocalDate shipDate, int qty, String message) {
    }

    private final JdbcTemplate jdbc;
    private final Partner partner;
    private final Path file;
    private final Path outbox;
    private final Path reportDir;

    public OutputFilesTasklet(JdbcTemplate jdbc, Partner partner, Path file, Path outbox, Path reportDir) {
        this.jdbc = jdbc;
        this.partner = partner;
        this.file = file;
        this.outbox = outbox;
        this.reportDir = reportDir;
    }

    @Override
    public RepeatStatus execute(StepContribution contribution, ChunkContext chunkContext) throws Exception {
        long fileId = ((Number) chunkContext.getStepContext().getJobExecutionContext().get("fileId")).longValue();
        List<Ack> acks = jdbc.query("""
                SELECT record_no, order_no, line_no, '00' AS result, ship_date, qty, '' AS message
                  FROM order_lines WHERE file_id = ?
                UNION ALL
                SELECT record_no, order_no, line_no, code, NULL, 0, message
                  FROM import_errors WHERE file_id = ? AND order_no IS NOT NULL
                ORDER BY record_no""",
                (rs, i) -> new Ack(rs.getInt(1), rs.getString(2), rs.getInt(3), rs.getString(4),
                        rs.getObject(5, LocalDate.class), rs.getInt(6), rs.getString(7)), fileId, fileId);

        // 受注確認：取引先の形式で（CSV は UTF-8、固定長は 40 バイト・CRLF）
        Path ack = outbox.resolve(partner.code()).resolve("ACK_" + file.getFileName());
        Files.createDirectories(ack.getParent());
        List<String> lines = new ArrayList<>();
        if (partner.fileFormat().equals("FIXED")) {
            DateTimeFormatter ymd = DateTimeFormatter.BASIC_ISO_DATE;
            for (Ack a : acks) {
                lines.add(String.format("A%-8s%02d%-3s%-8s%05d%13s", a.orderNo(), a.lineNo(), a.result(),
                        a.shipDate() == null ? "" : a.shipDate().format(ymd), a.qty(), ""));
            }
            Files.write(ack, (String.join("\r\n", lines) + "\r\n").getBytes(Charset.forName("Windows-31J")));
        } else {
            DateTimeFormatter ymd = DateTimeFormatter.ofPattern("yyyy/MM/dd");
            lines.add("発注番号,行番号,結果,出荷予定日,数量,メッセージ");
            for (Ack a : acks) {
                lines.add(String.join(",", a.orderNo(), String.valueOf(a.lineNo()), a.result(),
                        a.shipDate() == null ? "" : a.shipDate().format(ymd), String.valueOf(a.qty()), csv(a.message())));
            }
            Files.write(ack, (String.join("\r\n", lines) + "\r\n").getBytes(StandardCharsets.UTF_8));
        }

        // エラー行のレポート（社内向け・Excel で開ける UTF-8 BOM つきの CSV）
        List<Map<String, Object>> errors = jdbc.queryForList("""
                SELECT record_no, order_no, line_no, code, message, raw FROM import_errors
                WHERE file_id = ? ORDER BY record_no""", fileId);
        String name = file.getFileName().toString();
        Path report = reportDir.resolve(partner.code()).resolve("ERR_" + name.substring(0, name.lastIndexOf('.')) + ".csv");
        Files.createDirectories(report.getParent());
        StringBuilder sb = new StringBuilder("﻿行,発注番号,行番号,コード,内容,元の行\r\n");
        for (Map<String, Object> e : errors) {
            sb.append(e.get("record_no")).append(',').append(nz(e.get("order_no"))).append(',').append(nz(e.get("line_no")))
                    .append(',').append(e.get("code")).append(',').append(csv((String) e.get("message")))
                    .append(',').append(csv((String) e.get("raw"))).append("\r\n");
        }
        Files.writeString(report, sb, StandardCharsets.UTF_8);
        log.info("受注確認 {}（{} 行）・エラー行のレポート {}（{} 行）", ack, acks.size(), report, errors.size());
        return RepeatStatus.FINISHED;
    }

    private static String nz(Object o) {
        return o == null ? "" : o.toString();
    }

    private static String csv(String s) {
        if (s == null || s.isEmpty()) {
            return "";
        }
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
