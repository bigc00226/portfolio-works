package com.example.edi.batch;

import java.nio.charset.Charset;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

import org.springframework.batch.infrastructure.item.file.FlatFileItemReader;
import org.springframework.batch.infrastructure.item.file.LineMapper;
import org.springframework.batch.infrastructure.item.file.builder.FlatFileItemReaderBuilder;
import org.springframework.batch.infrastructure.item.file.transform.DelimitedLineTokenizer;
import org.springframework.batch.infrastructure.item.file.transform.FieldSet;
import org.springframework.batch.infrastructure.item.file.transform.LineTokenizer;
import org.springframework.batch.infrastructure.item.file.transform.Range;
import org.springframework.core.io.Resource;

import com.example.edi.order.RawOrderLine;

/** 取引先ごとのファイルの形式（それぞれの仕様書のとおり） */
public final class PartnerReaders {

    private PartnerReaders() {
    }

    public static FlatFileItemReader<RawOrderLine> forPartner(String partner, Resource file) {
        return switch (partner) {
            case "T0012" -> t0012(file);
            case "T0027" -> t0027(file);
            default -> throw new IllegalArgumentException("ファイルの形式が未登録の取引先です：" + partner);
        };
    }

    /** T0012 みほんマート：CSV（UTF-8・1 行目は見出し・日付は yyyy/MM/dd） */
    public static FlatFileItemReader<RawOrderLine> t0012(Resource file) {
        DelimitedLineTokenizer tokenizer = new DelimitedLineTokenizer();
        tokenizer.setNames("orderNo", "lineNo", "orderDate", "shipToCode", "shipToName", "jan", "partnerItemCode",
                "itemName", "qty", "unitPrice", "deliveryDate");
        return new FlatFileItemReaderBuilder<RawOrderLine>()
                .name("partnerReader")
                .resource(file)
                .encoding("UTF-8")
                .linesToSkip(1)
                .lineMapper(mapper(tokenizer, DateTimeFormatter.ofPattern("yyyy/MM/dd")))
                .build();
    }

    /** T0027 サンプルホームセンター：固定長 128 バイト・改行は CRLF・文字コードは Shift_JIS（仕様書のとおり） */
    // ただし相手の Windows のシステムが書くのは MS932（Windows-31J）。丸数字や ～ の読み方が Shift_JIS と違う
    static final Charset T0027_CHARSET = Charset.forName("Windows-31J");
    static final String[] T0027_NAMES = {"recordType", "orderNo", "lineNo", "orderDate", "deliveryDate", "shipToCode",
            "shipToName", "jan", "partnerItemCode", "itemName", "qty", "unitPrice", "filler"};
    /** 仕様書の桁位置（バイト・1 から） */
    static final Range[] T0027_RANGES = {new Range(1, 1), new Range(2, 9), new Range(10, 11), new Range(12, 19),
            new Range(20, 27), new Range(28, 31), new Range(32, 51), new Range(52, 64), new Range(65, 72),
            new Range(73, 102), new Range(103, 107), new Range(108, 114), new Range(115, 128)};

    public static FlatFileItemReader<RawOrderLine> t0027(Resource file) {
        return new FlatFileItemReaderBuilder<RawOrderLine>()
                .name("partnerReader")
                .resource(file)
                .encoding(T0027_CHARSET.name())
                .lineMapper(mapper(new ByteFixedLengthTokenizer(T0027_CHARSET, T0027_NAMES, T0027_RANGES),
                        DateTimeFormatter.BASIC_ISO_DATE))
                .build();
    }

    private static LineMapper<RawOrderLine> mapper(LineTokenizer tokenizer, DateTimeFormatter dates) {
        return (line, lineNumber) -> {
            FieldSet f = tokenizer.tokenize(line);
            return new RawOrderLine(lineNumber, f.readString("orderNo"), f.readInt("lineNo"),
                    LocalDate.parse(f.readString("orderDate"), dates), LocalDate.parse(f.readString("deliveryDate"), dates),
                    f.readString("shipToCode"), f.readString("shipToName").strip(), f.readString("jan"),
                    f.readString("partnerItemCode"), f.readString("itemName").strip(), f.readInt("qty"),
                    f.readInt("unitPrice"));
        };
    }
}
