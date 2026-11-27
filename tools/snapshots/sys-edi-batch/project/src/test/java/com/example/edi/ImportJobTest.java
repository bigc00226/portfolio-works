package com.example.edi;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.batch.core.BatchStatus;
import org.springframework.batch.test.JobRepositoryTestUtils;
import org.springframework.batch.test.context.SpringBatchTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBatchTest
class ImportJobTest extends TestDatabase {

    @Autowired
    ImportCommand importer;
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
    }

    /** サンプルを inbox\<取引先コード>\ に置く */
    private Path receive(String partner, String sample) throws IOException {
        Path file = inbox.resolve(partner).resolve(sample);
        Files.createDirectories(file.getParent());
        try (InputStream in = new ClassPathResource("samples/" + sample).getInputStream()) {
            Files.copy(in, file);
        }
        return file;
    }

    private int orderLines() {
        return jdbc.queryForObject("SELECT count(*) FROM order_lines", Integer.class);
    }

    @Test
    void CSVを取り込んでエラー行を記録する() throws Exception {
        assertEquals(BatchStatus.COMPLETED, importer.importFile(receive("T0012", "T0012-sample.csv")).getStatus());
        assertEquals(8, orderLines());
        assertEquals(List.of("E01", "E05"), jdbc.queryForList("SELECT code FROM import_errors ORDER BY record_no", String.class));
    }
}
