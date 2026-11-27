package com.example.edi.order;

import java.time.LocalDate;

/** 取引先のファイルの 1 行（取引先ごとの読み方は PartnerReaders） */
public record RawOrderLine(
        int recordNo,          // ファイルの何行目か
        String orderNo,        // 取引先の発注番号
        int lineNo,
        LocalDate orderDate,
        LocalDate deliveryDate,
        String shipToCode,
        String shipToName,
        String jan,
        String partnerItemCode,
        String itemName,
        int qty,
        int unitPrice) {
}
