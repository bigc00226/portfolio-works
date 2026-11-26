import { PGlite } from '@electric-sql/pglite';
import { taxOf, type PurchaseOrder } from './purchase-order.ts';
import type { Item, Lot, Supplier } from './types.ts';

/** PostgreSQL（開発環境は PGlite・データは ./data/pg） */
export const db = new PGlite(process.env.DATA_DIR ?? './data/pg');

const day = (v: Date | string): string => (v instanceof Date ? v.toISOString().slice(0, 10) : v);

type SupplierRow = { id: string; name: string; lead_days: number };
type ItemRow = { sku: string; name: string; storage: Item['storage']; unit: string; case_qty: number; case_cost: number; min_remain_days: number; supplier_id: string };
type LotRow = { lot_no: string; sku: string; qty: number; mfg_date: Date; best_before: Date };

export async function suppliers(): Promise<Supplier[]> {
  const { rows } = await db.query<SupplierRow>('SELECT * FROM suppliers ORDER BY id');
  return rows.map((s) => ({ id: s.id, name: s.name, leadDays: s.lead_days }));
}

export async function items(): Promise<Item[]> {
  const { rows } = await db.query<ItemRow>('SELECT * FROM items ORDER BY supplier_id, sku');
  return rows.map((i) => ({
    sku: i.sku, name: i.name, storage: i.storage, unit: i.unit, caseQty: i.case_qty, caseCost: i.case_cost,
    minRemainDays: i.min_remain_days, supplierId: i.supplier_id,
  }));
}

export async function lots(): Promise<Lot[]> {
  const { rows } = await db.query<LotRow>('SELECT * FROM lots WHERE qty > 0 ORDER BY sku, best_before, lot_no');
  return rows.map((l) => ({ lotNo: l.lot_no, sku: l.sku, qty: l.qty, mfgDate: day(l.mfg_date), bestBefore: day(l.best_before) }));
}

/** sku ごと・日ごとの出荷数（期間 [from, to)） */
export async function shipments(from: string, to: string): Promise<Map<string, Map<string, number>>> {
  const { rows } = await db.query<{ sku: string; ship_date: Date; qty: number }>(
    'SELECT sku, ship_date, sum(qty)::int AS qty FROM shipments WHERE ship_date >= $1 AND ship_date < $2 GROUP BY sku, ship_date',
    [from, to],
  );
  const out = new Map<string, Map<string, number>>();
  for (const s of rows) {
    const bySku = out.get(s.sku) ?? new Map<string, number>();
    bySku.set(day(s.ship_date), s.qty);
    out.set(s.sku, bySku);
  }
  return out;
}

/** 発注残（まだ入荷していない発注・単位はケース） */
export async function onOrder(): Promise<Map<string, number>> {
  const { rows } = await db.query<{ sku: string; cases: number }>(
    "SELECT l.sku, sum(l.cases)::int AS cases FROM purchase_order_lines l JOIN purchase_orders p USING (po_no) WHERE p.status = '発注済' GROUP BY l.sku",
  );
  return new Map(rows.map((x) => [x.sku, x.cases]));
}

/** その日の発注書の数（発注番号の連番に使う） */
export async function countOrders(orderDate: string): Promise<number> {
  const { rows } = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM purchase_orders WHERE order_date = $1', [orderDate]);
  return rows[0]?.n ?? 0;
}

export async function savePurchaseOrders(pos: PurchaseOrder[]): Promise<void> {
  await db.transaction(async (tx) => {
    for (const po of pos) {
      await tx.query('INSERT INTO purchase_orders (po_no, supplier_id, order_date, arrival_date) VALUES ($1, $2, $3, $4)', [po.poNo, po.supplier.id, po.orderDate, po.arrivalDate]);
      for (const l of po.lines) {
        await tx.query('INSERT INTO purchase_order_lines (po_no, line_no, sku, cases, case_cost) VALUES ($1, $2, $3, $4, $5)', [po.poNo, l.lineNo, l.sku, l.cases, l.caseCost]);
      }
    }
  });
}

type PORow = { po_no: string; order_date: Date; arrival_date: Date; status: string; supplier_id: string; supplier_name: string; lead_days: number };

export async function purchaseOrders(): Promise<(PurchaseOrder & { status: string })[]> {
  const { rows } = await db.query<PORow>(
    'SELECT p.*, s.name AS supplier_name, s.lead_days FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id ORDER BY p.po_no DESC',
  );
  const { rows: lines } = await db.query<{ po_no: string; line_no: number; sku: string; cases: number; case_cost: number; name: string; unit: string; case_qty: number }>(
    'SELECT l.*, i.name, i.unit, i.case_qty FROM purchase_order_lines l JOIN items i USING (sku) ORDER BY l.po_no, l.line_no',
  );
  return rows.map((p) => {
    const list = lines.filter((l) => l.po_no === p.po_no).map((l) => ({
      lineNo: l.line_no, sku: l.sku, name: l.name, unit: l.unit, caseQty: l.case_qty, cases: l.cases, caseCost: l.case_cost, amount: l.cases * l.case_cost,
    }));
    const subtotal = list.reduce((a, l) => a + l.amount, 0);
    const tax = taxOf(subtotal);
    return {
      poNo: p.po_no, status: p.status, orderDate: day(p.order_date), arrivalDate: day(p.arrival_date),
      supplier: { id: p.supplier_id, name: p.supplier_name, leadDays: p.lead_days },
      lines: list, subtotal, tax, total: subtotal + tax,
    };
  });
}
