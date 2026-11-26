import { arrivalDate } from './reorder.ts';
import type { ISODate, Item, Suggestion, Supplier } from './types.ts';

export type POLine = { lineNo: number; sku: string; name: string; unit: string; caseQty: number; cases: number; caseCost: number; amount: number };
export type PurchaseOrder = {
  poNo: string;
  supplier: Supplier;
  orderDate: ISODate;
  arrivalDate: ISODate;
  lines: POLine[];
  subtotal: number;   // 税抜
  tax: number;
  total: number;
};

/** 消費税：飲食料品は軽減税率 8%（発注書ごとに 1 円未満切り捨て） */
export const TAX_PERCENT = 8;
export const taxOf = (subtotal: number): number => Math.floor((subtotal * TAX_PERCENT) / 100);

/** 発注提案から発注書を作る：仕入先ごとに 1 枚、発注番号は PO-YYYYMMDD-連番 */
export function buildPurchaseOrders(suggestions: Suggestion[], items: Item[], suppliers: Supplier[], orderDate: ISODate, firstSeq = 1): PurchaseOrder[] {
  const lines = new Map<string, POLine[]>();
  for (const s of suggestions) {
    if (s.cases <= 0) continue;
    const item = items.find((i) => i.sku === s.sku);
    if (!item) throw new Error(`商品がありません: ${s.sku}`);
    const list = lines.get(item.supplierId) ?? [];
    list.push({ lineNo: list.length + 1, sku: item.sku, name: item.name, unit: item.unit, caseQty: item.caseQty, cases: s.cases, caseCost: item.caseCost, amount: s.cases * item.caseCost });
    lines.set(item.supplierId, list);
  }
  let seq = firstSeq;
  return suppliers.filter((sp) => lines.has(sp.id)).map((supplier) => {
    const list = lines.get(supplier.id) ?? [];
    const subtotal = list.reduce((a, l) => a + l.amount, 0);
    const tax = taxOf(subtotal);
    return {
      poNo: `PO-${orderDate.replaceAll('-', '')}-${String(seq++).padStart(3, '0')}`,
      supplier,
      orderDate,
      arrivalDate: arrivalDate(orderDate, supplier.leadDays),
      lines: list,
      subtotal,
      tax,
      total: subtotal + tax,
    };
  });
}
