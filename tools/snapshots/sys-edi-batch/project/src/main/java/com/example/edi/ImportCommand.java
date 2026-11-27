package com.example.edi;

import java.nio.file.Path;
import java.time.YearMonth;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.batch.core.BatchStatus;
import org.springframework.batch.core.job.Job;
import org.springframework.batch.core.job.JobExecution;
import org.springframework.batch.core.job.parameters.JobParameters;
import org.springframework.batch.core.job.parameters.JobParametersBuilder;
import org.springframework.batch.core.launch.JobInstanceAlreadyCompleteException;
import org.springframework.batch.core.launch.JobOperator;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ExitCodeGenerator;
import org.springframework.stereotype.Component;

import com.example.edi.order.BusinessCalendar;
import com.example.edi.order.Sha256;

/** コマンド：import（受注データの取込）・calendar（営業日カレンダーの登録） */
@Component
public class ImportCommand implements ApplicationRunner, ExitCodeGenerator {

    private static final Logger log = LoggerFactory.getLogger(ImportCommand.class);

    private final JobOperator jobOperator;
    private final Job importJob;
    private final BusinessCalendar calendar;
    private int exitCode = 0;

    ImportCommand(JobOperator jobOperator, Job importJob, BusinessCalendar calendar) {
        this.jobOperator = jobOperator;
        this.importJob = importJob;
        this.calendar = calendar;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        List<String> a = args.getNonOptionArgs();
        if (a.isEmpty()) {
            return;
        }
        switch (a.get(0)) {
            case "import" -> {
                for (String f : a.subList(1, a.size())) {
                    JobExecution run = importFile(Path.of(f));
                    if (run != null && run.getStatus() != BatchStatus.COMPLETED) {
                        exitCode = 1; // 失敗したら、後のファイルは取り込まない（順番を守る）
                        return;
                    }
                }
            }
            case "calendar" -> calendar.register(YearMonth.parse(a.get(1)));
            default -> {
            }
        }
    }

    /** inbox\<取引先コード>\<ファイル> を取り込む */
    public JobExecution importFile(Path file) throws Exception {
        String partner = file.getParent().getFileName().toString();
        String sha256 = Sha256.of(file);
        JobParameters params = new JobParametersBuilder()
                .addString("partner", partner)
                .addString("sha256", sha256)               // 同じ内容のファイル＝同じジョブ（失敗していたら、その続きから）
                .addString("file", file.toString(), false) // ファイル名は見分けるのに使わない
                .toJobParameters();
        try {
            return jobOperator.start(importJob, params);
        } catch (JobInstanceAlreadyCompleteException e) {
            log.warn("取込済みのファイルです（重複）：{}", file.getFileName());
            return null; // 何もしない
        }
    }

    @Override
    public int getExitCode() {
        return exitCode;
    }
}
