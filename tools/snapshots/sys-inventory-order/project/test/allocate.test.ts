import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allocate } from '../src/allocate.ts';
import type { Lot } from '../src/types.ts';

// 生クリーム（最低残存 3 日）・11/02 納品分
const L1029: Lot = { lotNo: 'M1101-1029', sku: 'M-1101', qty: 30, mfgDate: '2026-10-29', bestBefore: '2026-11-11' };
const L1018: Lot = { lotNo: 'M1101-1018', sku: 'M-1101', qty: 12, mfgDate: '2026-10-18', bestBefore: '2026-10-31' };
const L1024: Lot = { lotNo: 'M1101-1024', sku: 'M-1101', qty: 18, mfgDate: '2026-10-24', bestBefore: '2026-11-06' };
const lots = [L1029, L1018, L1024];
const picked = (r: ReturnType<typeof allocate>) => r.picks.map((p) => `${p.lotNo}×${p.qty}`);

test('賞味期限の早いロットから引き当てる', () => {
  const r = allocate(lots, 24, '2026-11-02', 3);
  assert.deepEqual(picked(r), ['M1101-1024×18', 'M1101-1029×6']);
});

test('期限切れのロットは引き当てない', () => {
  const r = allocate(lots, 60, '2026-11-02', 3);
  assert.deepEqual(picked(r), ['M1101-1024×18', 'M1101-1029×30']);
  assert.equal(r.short, 12);
});

test('残存日数が足りないロットは引き当てない（最低 5 日）', () => {
  const r = allocate(lots, 24, '2026-11-02', 5);
  assert.deepEqual(picked(r), ['M1101-1029×24']);
});

test('足りない数は short に', () => {
  const r = allocate([L1029], 40, '2026-11-02', 3);
  assert.deepEqual(picked(r), ['M1101-1029×30']);
  assert.equal(r.short, 10);
});
