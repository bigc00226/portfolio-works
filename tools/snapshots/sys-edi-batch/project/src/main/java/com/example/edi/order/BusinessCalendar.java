package com.example.edi.order;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.MonthDay;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** 営業日カレンダー（business_calendar）：月ごとに登録する。登録していない日を聞かれたら止める */
@Component
public class BusinessCalendar {

    private static final Logger log = LoggerFactory.getLogger(BusinessCalendar.class);

    private final JdbcTemplate jdbc;
    private final List<MonthDay> closedDays;

    public BusinessCalendar(JdbcTemplate jdbc, @Value("${edi.calendar.closed-days}") List<String> closedDays) {
        this.jdbc = jdbc;
        this.closedDays = closedDays.stream().map(s -> MonthDay.parse("--" + s)).toList();
    }

    /** 登録済みの日（1 回のジョブの間はこれを使う） */
    public Days load() {
        Map<LocalDate, Boolean> open = new HashMap<>();
        jdbc.query("SELECT day, open FROM business_calendar",
                rs -> { open.put(rs.getObject(1, LocalDate.class), rs.getBoolean(2)); });
        return new Days(open);
    }

    /** 1 か月分を登録する：土日と年末年始は休み */
    public void register(YearMonth month) {
        int open = 0;
        for (LocalDate d = month.atDay(1); !d.isAfter(month.atEndOfMonth()); d = d.plusDays(1)) {
            boolean weekend = d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY;
            boolean closed = closedDays.contains(MonthDay.from(d));
            jdbc.update("""
                    INSERT INTO business_calendar (day, open, note) VALUES (?, ?, ?)
                    ON CONFLICT (day) DO UPDATE SET open = EXCLUDED.open, note = EXCLUDED.note""",
                    d, !weekend && !closed, closed ? "年末年始の休業" : null);
            open += (!weekend && !closed) ? 1 : 0;
        }
        log.info("営業日カレンダー {} を登録しました（営業日 {} 日・休み {} 日）", month, open, month.lengthOfMonth() - open);
    }

    /** 登録済みの日で、n 営業日後・前を数える */
    public static class Days {

        private final Map<LocalDate, Boolean> open;

        public Days(Map<LocalDate, Boolean> open) {
            this.open = open;
        }

        public boolean isOpen(LocalDate day) {
            Boolean o = open.get(day);
            if (o == null) {
                throw new NotRegisteredException(day);
            }
            return o;
        }

        public LocalDate plus(LocalDate day, int n) {
            LocalDate d = day;
            for (int i = 0; i < n;) {
                d = d.plusDays(1);
                i += isOpen(d) ? 1 : 0;
            }
            return d;
        }

        public LocalDate minus(LocalDate day, int n) {
            LocalDate d = day;
            for (int i = 0; i < n;) {
                d = d.minusDays(1);
                i += isOpen(d) ? 1 : 0;
            }
            return d;
        }
    }

    /** カレンダーが未登録の月：エラー行ではなく、ジョブを止める（登録してから再実行） */
    public static class NotRegisteredException extends IllegalStateException {

        public NotRegisteredException(LocalDate day) {
            super("営業日カレンダーに " + day + " がありません（" + YearMonth.from(day) + " が未登録）");
        }
    }
}
