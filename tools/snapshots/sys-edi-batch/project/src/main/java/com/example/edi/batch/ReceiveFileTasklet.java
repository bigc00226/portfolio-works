package com.example.edi.batch;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.batch.core.ExitStatus;
import org.springframework.batch.core.scope.context.ChunkContext;
import org.springframework.batch.core.step.StepContribution;
import org.springframework.batch.core.step.tasklet.Tasklet;
import org.springframework.batch.infrastructure.repeat.RepeatStatus;
import org.springframework.jdbc.core.JdbcTemplate;

import com.example.edi.order.Sha256;

/** 受信したファイルを記録する。同じ内容（SHA-256）のファイルを取込済みなら、何もしないで終わる */
public class ReceiveFileTasklet implements Tasklet {

    private static final Logger log = LoggerFactory.getLogger(ReceiveFileTasklet.class);

    private final JdbcTemplate jdbc;
    private final String partner;
    private final Path file;

    public ReceiveFileTasklet(JdbcTemplate jdbc, String partner, Path file) {
        this.jdbc = jdbc;
        this.partner = partner;
        this.file = file;
    }

    @Override
    public RepeatStatus execute(StepContribution contribution, ChunkContext chunkContext) throws Exception {
        String sha256 = Sha256.of(file);
        List<Map<String, Object>> same = jdbc.queryForList("SELECT id, status FROM received_files WHERE sha256 = ?", sha256);
        long fileId;
        if (same.isEmpty()) {
            fileId = jdbc.queryForObject("""
                    INSERT INTO received_files (partner_code, file_name, sha256, status)
                    VALUES (?, ?, ?, 'IMPORTING') RETURNING id""", Long.class, partner, file.getFileName().toString(), sha256);
        } else if ("IMPORTED".equals(same.get(0).get("status"))) {
            log.warn("取込済みのファイルと同じ内容です（重複）：{}", file.getFileName());
            contribution.setExitStatus(new ExitStatus("DUPLICATE"));
            return RepeatStatus.FINISHED;
        } else { // 前に失敗したファイルを、もう一度
            fileId = ((Number) same.get(0).get("id")).longValue();
            jdbc.update("UPDATE received_files SET status = 'IMPORTING' WHERE id = ?", fileId);
        }
        chunkContext.getStepContext().getStepExecution().getJobExecution().getExecutionContext().putLong("fileId", fileId);
        return RepeatStatus.FINISHED;
    }
}
