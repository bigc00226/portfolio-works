package com.example.edi.batch;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.batch.infrastructure.item.ExecutionContext;
import org.springframework.batch.infrastructure.item.file.FlatFileItemReader;
import org.springframework.core.io.ClassPathResource;

import com.example.edi.order.RawOrderLine;

/** T0027 サンプルホームセンターの固定長：仕様書に付いてきたサンプル（3 行） */
class T0027LayoutTest {

    private static List<RawOrderLine> read() throws Exception {
        FlatFileItemReader<RawOrderLine> reader = PartnerReaders.t0027(new ClassPathResource("samples/T0027-sample.dat"));
        reader.open(new ExecutionContext());
        List<RawOrderLine> lines = new ArrayList<>();
        for (RawOrderLine l; (l = reader.read()) != null;) {
            lines.add(l);
        }
        reader.close();
        return lines;
    }

    @Test
    void 全角の項目があっても桁がずれない() throws Exception {
        RawOrderLine l = read().get(0);
        assertEquals("サンプルＨＣ　北店", l.shipToName());
        assertEquals("9520020100197", l.jan());
        assertEquals(24, l.qty());
    }

    @Test
    void 丸数字の品名() throws Exception {
        assertEquals("ステンレス保存容器 角型①", read().get(1).itemName());
    }

    @Test
    void 品名の波ダッシュ() throws Exception {
        assertEquals("ガラス保存容器 300～500ml", read().get(2).itemName());
    }
}
