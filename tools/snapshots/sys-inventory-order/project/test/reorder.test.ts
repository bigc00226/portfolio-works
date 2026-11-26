import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { arrivalDate, demandStats, reorderPoint, safetyStock, suggest } from '../src/reorder.ts';
import type { Item } from '../src/types.ts';

const shrimp: Item = {
  sku: 'F-2203', name: '冷凍むきえび 1kg', storage: '冷凍', unit: '袋',
  caseQty: 10, caseCost: 18500, minRemainDays: 60, supplierId: 'S02',
};

test('出荷の平均と標準偏差', () => {
  const { mean, sd } = demandStats([12, 15, 9, 14, 18, 16, 14, 14]);
  assert.equal(mean, 14);
  assert.equal(sd.toFixed(2), '2.67');
});

test('安全在庫と発注点（リードタイム 2 営業日）', () => {
  const safety = safetyStock(2.67, 2); // 1.65 × 2.67 × √2 = 6.23
  assert.equal(safety, 7);
  assert.equal(reorderPoint(14, 2, safety), 35);
});

describe('納品予定日（リードタイムは営業日）', () => {
  test('文化の日をはさむ', () => {
    assert.equal(arrivalDate('2026-11-02', 3), '2026-11-06');
  });
  test('金曜の発注は週明けに数える', () => {
    assert.equal(arrivalDate('2026-11-06', 2), '2026-11-10');
  });
});

test('発注残があれば提案しない', () => {
  const s = suggest(shrimp, [7, 9, 6, 8, 10, 7, 8, 9], 20, 4, 4);
  assert.equal(s.cases, 0);
});

test('ケース単位に切り上げる（入数 10）', () => {
  const s = suggest(shrimp, [7, 9, 6, 8, 10, 7, 8, 9], 20, 0, 4);
  assert.equal(s.reorderPoint, 37);
  assert.equal(s.cases, 6); // 57 袋 → 6 ケース
});
