package com.example.edi.web;

import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

/** 管理画面：ジョブの実行履歴・受信ファイルごとのエラー行と受注明細 */
@Controller
public class AdminController {

    /** 実行（BATCH_JOB_EXECUTION）と取込のステップの件数・受信ファイル */
    private static final String EXECUTIONS = """
            SELECT e.job_execution_id AS id, e.job_instance_id AS instance, e.status, e.exit_code,
                   regexp_replace(split_part(e.exit_message, chr(10), 1), '^([a-z]\\w*\\.)+', '') AS why,
                   e.start_time, e.end_time, p.parameter_value AS partner, f.parameter_value AS file,
                   r.id AS file_id, r.file_name,
                   s.read_count + s.read_skip_count AS read, s.write_count AS written,
                   s.read_skip_count + s.process_skip_count + s.write_skip_count AS errors,
                   (SELECT count(*) FROM batch_job_execution x
                     WHERE x.job_instance_id = e.job_instance_id AND x.job_execution_id < e.job_execution_id) AS attempt
              FROM batch_job_execution e
              JOIN batch_job_execution_params p ON p.job_execution_id = e.job_execution_id AND p.parameter_name = 'partner'
              JOIN batch_job_execution_params f ON f.job_execution_id = e.job_execution_id AND f.parameter_name = 'file'
              LEFT JOIN received_files r ON r.partner_code = p.parameter_value
                   AND r.file_name = regexp_replace(f.parameter_value, '^.*[\\\\/]', '')
              LEFT JOIN batch_step_execution s ON s.job_execution_id = e.job_execution_id AND s.step_name = 'importStep'
            """;

    private final JdbcTemplate jdbc;

    public AdminController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/")
    String executions(Model model) {
        model.addAttribute("rows", jdbc.queryForList(EXECUTIONS + " ORDER BY e.job_execution_id DESC"));
        return "executions";
    }

    @GetMapping("/files/{id}")
    String file(@PathVariable long id, Model model) {
        Map<String, Object> file = jdbc.queryForMap("""
                SELECT r.*, p.name AS partner_name,
                       (SELECT count(*) FROM order_lines o WHERE o.file_id = r.id) AS lines,
                       (SELECT count(*) FROM (SELECT DISTINCT order_no, line_no FROM order_lines o WHERE o.file_id = r.id) d) AS orders
                  FROM received_files r JOIN partners p ON p.code = r.partner_code WHERE r.id = ?""", id);
        model.addAttribute("file", file);
        model.addAttribute("runs", jdbc.queryForList(EXECUTIONS + " WHERE r.id = ? ORDER BY e.job_execution_id", id));
        model.addAttribute("errors", jdbc.queryForList(
                "SELECT record_no, order_no, line_no, code, message, raw FROM import_errors WHERE file_id = ? ORDER BY record_no, id", id));
        return "file";
    }

    @GetMapping("/files/{id}/orders")
    String orders(@PathVariable long id, Model model) {
        model.addAttribute("file", jdbc.queryForMap("SELECT r.*, p.name AS partner_name FROM received_files r JOIN partners p ON p.code = r.partner_code WHERE r.id = ?", id));
        model.addAttribute("orders", jdbc.queryForList("""
                SELECT o.*, count(*) OVER (PARTITION BY o.partner_code, o.order_no, o.line_no) AS copies
                  FROM order_lines o WHERE o.file_id = ? ORDER BY o.record_no, o.id""", id));
        return "orders";
    }
}
