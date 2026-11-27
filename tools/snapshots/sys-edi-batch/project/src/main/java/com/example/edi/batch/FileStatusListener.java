package com.example.edi.batch;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.batch.core.BatchStatus;
import org.springframework.batch.core.ExitStatus;
import org.springframework.batch.core.job.JobExecution;
import org.springframework.batch.core.listener.JobExecutionListener;
import org.springframework.jdbc.core.JdbcTemplate;

/** ジョブの終わり：受信ファイルの状態（取込済み・失敗）を記録して、件数をまとめて出す */
public class FileStatusListener implements JobExecutionListener {

    private static final Logger log = LoggerFactory.getLogger(FileStatusListener.class);

    private final JdbcTemplate jdbc;

    public FileStatusListener(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void afterJob(JobExecution job) {
        Object fileId = job.getExecutionContext().get("fileId");
        if (fileId == null || "DUPLICATE".equals(job.getExitStatus().getExitCode())) {
            return;
        }
        boolean ok = job.getStatus() == BatchStatus.COMPLETED;
        jdbc.update("UPDATE received_files SET status = ? WHERE id = ?", ok ? "IMPORTED" : "FAILED", fileId);
        if (!ok && !job.getAllFailureExceptions().isEmpty()) { // 管理画面に出す原因：いちばん元の例外を 1 行で
            Throwable t = job.getAllFailureExceptions().get(0);
            while (t.getCause() != null) {
                t = t.getCause();
            }
            job.setExitStatus(new ExitStatus(job.getExitStatus().getExitCode(), t.getClass().getSimpleName() + ": " + t.getMessage()));
        }
        String file = job.getJobParameters().getString("file");
        job.getStepExecutions().stream().filter(s -> s.getStepName().equals("importStep")).findFirst().ifPresent(s -> {
            if (ok) {
                log.info("取込完了 {}：読込 {} 行・登録 {} 行・エラー行 {} 行", file, s.getReadCount() + s.getReadSkipCount(),
                        s.getWriteCount(), s.getSkipCount());
            } else { // 止まったチャンクはロールバック済み：登録はコミットできた分だけ
                log.info("取込失敗 {}：登録 {} 行（コミット済み）・エラー行 {} 行", file, s.getWriteCount(), s.getSkipCount());
            }
        });
    }
}
