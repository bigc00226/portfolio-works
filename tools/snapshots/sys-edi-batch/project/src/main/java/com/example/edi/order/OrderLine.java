package com.example.edi.order;

import java.time.LocalDate;

/** 確認して自社品番に変換した受注明細（order_lines の 1 行） */
public record OrderLine(
        long fileId,
        int recordNo,
        String partnerCode,
        String orderNo,
        int lineNo,
        LocalDate orderDate,
        String shipToCode,
        String shipToName,
        String jan,
        String partnerItemCode,
        String itemCode,
        String itemName,
        int qty,
        int unitPrice,
        LocalDate deliveryDate,
        LocalDate shipDate) {
}
