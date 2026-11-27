package com.example.edi.batch;

import java.nio.file.Path;

import javax.sql.DataSource;

import org.springframework.batch.core.configuration.annotation.StepScope;
import org.springframework.batch.core.job.Job;
import org.springframework.batch.core.job.builder.JobBuilder;
import org.springframework.batch.core.repository.JobRepository;
import org.springframework.batch.core.step.Step;
import org.springframework.batch.core.step.builder.StepBuilder;
import org.springframework.batch.infrastructure.item.database.JdbcBatchItemWriter;
import org.springframework.batch.infrastructure.item.database.builder.JdbcBatchItemWriterBuilder;
import org.springframework.batch.infrastructure.item.file.FlatFileItemReader;
import org.springframework.batch.infrastructure.item.file.FlatFileParseException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.FileSystemResource;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.SimplePropertySqlParameterSource;
import org.springframework.transaction.PlatformTransactionManager;

import com.example.edi.order.BusinessCalendar;
import com.example.edi.order.MasterData;
import com.example.edi.order.OrderLine;
import com.example.edi.order.RawOrderLine;
import com.example.edi.order.RejectedLineException;

/** 受注データの取込ジョブ：受信の記録 → 1 行ずつ確認して登録（100 行ごとにコミット）→ 受注確認とエラー行のレポート */
@Configuration
public class ImportJobConfig {

    @Bean
    Job importJob(JobRepository jobRepository, Step receiveStep, Step importStep, Step outputStep, FileStatusListener fileStatus) {
        return new JobBuilder("importOrders", jobRepository)
                .start(receiveStep).on("DUPLICATE").end("DUPLICATE") // 同じ内容のファイルは取込済み
                .from(receiveStep).on("COMPLETED").to(importStep)
                .next(outputStep)
                .end()
                .listener(fileStatus)
                .build();
    }

    @Bean
    Step receiveStep(JobRepository jobRepository, PlatformTransactionManager tm, ReceiveFileTasklet receiveFile) {
        return new StepBuilder("receiveStep", jobRepository).tasklet(receiveFile, tm).build();
    }

    @Bean
    Step importStep(JobRepository jobRepository, PlatformTransactionManager tm, FlatFileItemReader<RawOrderLine> partnerReader,
            OrderLineProcessor orderLineProcessor, JdbcBatchItemWriter<OrderLine> orderLineWriter, ErrorRowListener errorRows) {
        return new StepBuilder("importStep", jobRepository)
                .<RawOrderLine, OrderLine>chunk(100)
                .transactionManager(tm)
                .reader(partnerReader)
                .processor(orderLineProcessor)
                .writer(orderLineWriter)
                .faultTolerant()
                .skip(FlatFileParseException.class, RejectedLineException.class, // 形式の誤り・確認でエラーの行
                        DuplicateKeyException.class)                            // 登録済みの発注（同じ発注番号・行番号）
                .skipLimit(20) // エラー行が 20 を超えたら、ファイルがおかしいとみなして止める
                .skipListener(errorRows)
                .build();
    }

    @Bean
    Step outputStep(JobRepository jobRepository, PlatformTransactionManager tm, OutputFilesTasklet outputFiles) {
        return new StepBuilder("outputStep", jobRepository).tasklet(outputFiles, tm).build();
    }

    @Bean
    @StepScope
    FlatFileItemReader<RawOrderLine> partnerReader(@Value("#{jobParameters['partner']}") String partner,
            @Value("#{jobParameters['file']}") String file) {
        return PartnerReaders.forPartner(partner, new FileSystemResource(file));
    }

    @Bean
    @StepScope
    OrderLineProcessor orderLineProcessor(@Value("#{jobParameters['partner']}") String partner,
            @Value("#{jobExecutionContext['fileId']}") Long fileId, MasterData masters, BusinessCalendar calendar) {
        return new OrderLineProcessor(fileId, masters.partner(partner), masters.items(), masters.itemMap(partner), calendar.load());
    }

    @Bean
    JdbcBatchItemWriter<OrderLine> orderLineWriter(DataSource dataSource) {
        return new JdbcBatchItemWriterBuilder<OrderLine>()
                .dataSource(dataSource)
                .sql("""
                        INSERT INTO order_lines (file_id, record_no, partner_code, order_no, line_no, order_date, ship_to_code,
                            ship_to_name, jan, partner_item_code, item_code, item_name, qty, unit_price, delivery_date, ship_date)
                        VALUES (:fileId, :recordNo, :partnerCode, :orderNo, :lineNo, :orderDate, :shipToCode,
                            :shipToName, :jan, :partnerItemCode, :itemCode, :itemName, :qty, :unitPrice, :deliveryDate, :shipDate)""")
                .itemSqlParameterSourceProvider(SimplePropertySqlParameterSource::new)
                .build();
    }

    @Bean
    @StepScope
    ErrorRowListener errorRows(JdbcTemplate jdbc, @Value("#{jobExecutionContext['fileId']}") Long fileId) {
        return new ErrorRowListener(jdbc, fileId);
    }

    @Bean
    @StepScope
    ReceiveFileTasklet receiveFile(JdbcTemplate jdbc, @Value("#{jobParameters['partner']}") String partner,
            @Value("#{jobParameters['file']}") String file) {
        return new ReceiveFileTasklet(jdbc, partner, Path.of(file));
    }

    @Bean
    @StepScope
    OutputFilesTasklet outputFiles(JdbcTemplate jdbc, MasterData masters, @Value("#{jobParameters['partner']}") String partner,
            @Value("#{jobParameters['file']}") String file, @Value("${edi.outbox}") String outbox,
            @Value("${edi.report}") String report) {
        return new OutputFilesTasklet(jdbc, masters.partner(partner), Path.of(file), Path.of(outbox), Path.of(report));
    }

    @Bean
    FileStatusListener fileStatus(JdbcTemplate jdbc) {
        return new FileStatusListener(jdbc);
    }
}
