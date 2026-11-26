import assert from 'node:assert/strict';
import { test } from 'node:test';
import { improve, twoOpt } from '../src/improve.ts';
import { feasible, schedule } from '../src/schedule.ts';
import { toMin } from '../src/time.ts';
import type { Order, Problem } from '../src/types.ts';

// 1 → 2 は遠い（20 分）が、1 → 3 → 2 は近い（5 + 5 分）
const time = [
  [0, 10, 10, 10],
  [10, 0, 20, 5],
  [10, 20, 0, 5],
  [10, 5, 5, 0],
];
const m = { time, dist: time.map((row) => row.map((t) => t * 300)) };
const order = (idx: number, from: string, to: string): Order => ({
  id: `T-${idx}`, idx, node: idx, area: '', address: '', from: toMin(from), to: toMin(to), containers: 1, service: 4,
});
const [o1, o2, o3] = [order(1, '16:00', '18:00'), order(2, '16:00', '18:00'), order(3, '18:00', '20:00')];
const p: Problem = {
  day: '2026-11-08',
  depot: { node: 0, name: 'センター' },
  vehicles: [{ id: 'v1', name: '1号車', capacity: 30, start: toMin('15:40'), end: toMin('21:30'), areas: [] }],
  orders: [o1, o2, o3],
};

test('2-opt は短くなっても時間指定に遅れる並びにしない', () => {
  // 1 → 3 → 2 なら 15 分短いが、3 は 18:00 まで渡せないので 2（〜18:00）に遅れる
  assert.equal(schedule([o1, o3, o2], p.vehicles[0]!, m).late, 9);
  assert.equal(twoOpt([o1, o2, o3], 0, p, m), null);
});

test('改善しても、守れていた時間指定・積載量・戻る期限は守れたまま', () => {
  const [route] = improve([[o1, o2, o3]], p, m);
  assert.equal(feasible(schedule(route!, p.vehicles[0]!, m), p.vehicles[0]!), true);
});
