package com.example.edi;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.YearMonth;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.batch.core.BatchStatus;
import org.springframework.batch.test.JobRepositoryTestUtils;
import org.springframework.batch.test.context.SpringBatchTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;

import com.example.edi.order.BusinessCalendar;

/** 失敗したジョブの再実行：コミット済みの行は飛ばして、続きから */
@SpringBatchTest
class RestartTest extends TestDatabase {

    @Autowired
    ImportCommand importer;
    @Autowired
    BusinessCalendar calendar;
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    JobRepositoryTestUtils jobs;
    @TempDir
    Path inbox;

    @BeforeEach
    void clean() {
        jobs.removeJobExecutions();
        jdbc.update("TRUNCATE order_lines, import_errors, received_files");
        jdbc.update("DELETE FROM business_calendar WHERE day >= DATE '2026-12-01'");
    }

    @Test
    void 失敗した取込をもう一度実行しても二重に登録しない() throws Exception {
        Path file = inbox.resolve("T0012").resolve("T0012-december.csv"); // 150 行。121 行目からは 12 月の納品日
        Files.createDirectories(file.getParent());
        try (InputStream in = new ClassPathResource("samples/T0012-december.csv").getInputStream()) {
            Files.copy(in, file);
        }
        assertEquals(BatchStatus.FAILED, importer.importFile(file).getStatus()); // 12 月のカレンダーが未登録で止まる
        calendar.register(YearMonth.of(2026, 12));
        assertEquals(BatchStatus.COMPLETED, importer.importFile(file).getStatus()); // 同じファイルをもう一度
        assertEquals(150, jdbc.queryForObject("SELECT count(*) FROM order_lines", Integer.class));
    }
}
