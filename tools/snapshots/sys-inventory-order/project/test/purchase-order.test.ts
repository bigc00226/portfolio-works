import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPurchaseOrders, taxOf } from '../src/purchase-order.ts';
import type { Item, Supplier } from '../src/types.ts';

const suppliers: Supplier[] = [
  { id: 'S01', name: 'サンプル乳業', leadDays: 2 },
  { id: 'S02', name: 'サンプル冷凍食品', leadDays: 4 },
];
const items: Item[] = [
  { sku: 'M-1102', name: '業務用 牛乳 1L', storage: '冷蔵', unit: '本', caseQty: 12, caseCost: 2280, minRemainDays: 3, supplierId: 'S01' },
  { sku: 'F-2203', name: '冷凍むきえび 1kg', storage: '冷凍', unit: '袋', caseQty: 10, caseCost: 18500, minRemainDays: 60, supplierId: 'S02' },
];

test('仕入先ごとに 1 枚・納品予定日は営業日で', () => {
  const pos = buildPurchaseOrders([
    { sku: 'F-2203', usable: 20, mean: 8, safety: 5, reorderPoint: 37, cases: 6 },
    { sku: 'M-1102', usable: 60, mean: 40, safety: 19, reorderPoint: 99, cases: 20 },
  ], items, suppliers, '2026-11-01');
  assert.deepEqual(pos.map((p) => [p.poNo, p.supplier.id, p.arrivalDate, p.subtotal]), [
    ['PO-20261101-001', 'S01', '2026-11-04', 45_600],
    ['PO-20261101-002', 'S02', '2026-11-06', 111_000],
  ]);
});

test('消費税は軽減税率 8%・1 円未満切り捨て', () => {
  assert.equal(taxOf(19_500), 1_560);
  assert.equal(taxOf(12_345), 987); // 987.6
});
