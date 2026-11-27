package com.example.edi.batch;

import java.time.LocalDate;
import java.util.Map;

import org.springframework.batch.infrastructure.item.ItemProcessor;

import com.example.edi.order.BusinessCalendar;
import com.example.edi.order.JanCode;
import com.example.edi.order.MasterData.Item;
import com.example.edi.order.MasterData.Partner;
import com.example.edi.order.OrderLine;
import com.example.edi.order.RawOrderLine;
import com.example.edi.order.RejectedLineException;

/**
 * 1 行ずつの確認と変換：JAN のチェックデジット → 取引先品番を自社品番に → 納品日とリードタイム（営業日）。
 * エラーの行は RejectedLineException（エラー行としてレポートに出し、ほかの行は取り込む）
 */
public class OrderLineProcessor implements ItemProcessor<RawOrderLine, OrderLine> {

    private final long fileId;
    private final Partner partner;
    private final Map<String, Item> items;
    private final Map<String, String> itemMap;
    private final BusinessCalendar.Days calendar;

    public OrderLineProcessor(long fileId, Partner partner, Map<String, Item> items, Map<String, String> itemMap,
            BusinessCalendar.Days calendar) {
        this.fileId = fileId;
        this.partner = partner;
        this.items = items;
        this.itemMap = itemMap;
        this.calendar = calendar;
    }

    @Override
    public OrderLine process(RawOrderLine r) {
        if (!JanCode.isValid(r.jan())) {
            throw new RejectedLineException("E01", "JAN のチェックデジットが違います（" + r.jan() + "）");
        }
        String itemCode = itemMap.get(r.partnerItemCode());
        if (itemCode == null) {
            throw new RejectedLineException("E02", "取引先品番が変換表にありません（" + r.partnerItemCode() + "）");
        }
        Item item = items.get(itemCode);
        if (!item.jan().equals(r.jan())) {
            throw new RejectedLineException("E03", "JAN と品番が合いません（" + itemCode + " の JAN は " + item.jan() + "）");
        }
        if (r.qty() <= 0) {
            throw new RejectedLineException("E04", "数量が 0 以下です");
        }
        // 出荷予定日＝納品日から配送の日数（営業日）を戻した日。受注日＋商品のリードタイム（営業日）より前なら間に合わない
        LocalDate shipDate = calendar.minus(r.deliveryDate(), partner.transitDays());
        LocalDate earliest = calendar.plus(r.orderDate(), item.leadDays());
        if (shipDate.isBefore(earliest)) {
            throw new RejectedLineException("E05", "納品日 " + r.deliveryDate() + " に間に合いません（最短の納品日 "
                    + calendar.plus(earliest, partner.transitDays()) + "）");
        }
        return new OrderLine(fileId, r.recordNo(), partner.code(), r.orderNo(), r.lineNo(), r.orderDate(),
                r.shipToCode(), r.shipToName(), r.jan(), r.partnerItemCode(), itemCode, r.itemName(), r.qty(),
                r.unitPrice(), r.deliveryDate(), shipDate);
    }
}
