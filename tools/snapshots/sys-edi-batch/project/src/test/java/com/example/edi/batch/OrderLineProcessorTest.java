package com.example.edi.batch;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.example.edi.order.BusinessCalendar;
import com.example.edi.order.MasterData.Item;
import com.example.edi.order.MasterData.Partner;
import com.example.edi.order.OrderLine;
import com.example.edi.order.RawOrderLine;
import com.example.edi.order.RejectedLineException;

class OrderLineProcessorTest {

    /** 2026 年 11 月（土日・11/3・11/23 は休み） */
    private static BusinessCalendar.Days november() {
        Map<LocalDate, Boolean> open = new HashMap<>();
        for (LocalDate d = LocalDate.of(2026, 11, 1); d.getMonthValue() == 11; d = d.plusDays(1)) {
            open.put(d, d.getDayOfWeek().getValue() < 6 && d.getDayOfMonth() != 3 && d.getDayOfMonth() != 23);
        }
        return new BusinessCalendar.Days(open);
    }

    private final OrderLineProcessor processor = new OrderLineProcessor(1L, new Partner("T0012", "みほんマート", "CSV", 2),
            Map.of("K-1001", new Item("K-1001", "9520010100114", "ステンレス保存容器 角型 S", 2)),
            Map.of("MM-10011", "K-1001"), november());

    private static RawOrderLine line(String jan, String deliveryDate) {
        return new RawOrderLine(2, "MM2611050001", 1, LocalDate.of(2026, 11, 5), LocalDate.parse(deliveryDate), "S012",
                "みほんマート 北町店", jan, "MM-10011", "ステンレス保存容器 角型S", 12, 680);
    }

    @Test
    void 出荷予定日は納品日の2営業日前() {
        OrderLine o = processor.process(line("9520010100114", "2026-11-12"));
        assertEquals("K-1001", o.itemCode());
        assertEquals(LocalDate.of(2026, 11, 10), o.shipDate());
    }

    @Test
    void JANのチェックデジットが違う行はエラー() {
        RejectedLineException e = assertThrows(RejectedLineException.class,
                () -> processor.process(line("9520010100115", "2026-11-12")));
        assertEquals("E01", e.code());
    }

    @Test
    void リードタイムに間に合わない納品日はエラー() {
        // 11/5（木）の受注 → 出荷は早くて 11/9（月）→ 納品は早くて 11/11（水）
        RejectedLineException e = assertThrows(RejectedLineException.class,
                () -> processor.process(line("9520010100114", "2026-11-10")));
        assertEquals("E05", e.code());
    }
}
