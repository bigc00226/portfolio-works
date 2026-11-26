import assert from 'node:assert/strict';
import { test } from 'node:test';
import { feasible, schedule } from '../src/schedule.ts';
import { hm, toMin } from '../src/time.ts';
import type { Order, Vehicle } from '../src/types.ts';

// センター（0）と届け先 A（1）・B（2）・C（3）のあいだの走行時間（分）。距離は 1 分 = 300 m
const time = [
  [0, 12, 20, 15],
  [12, 0, 9, 14],
  [20, 9, 0, 8],
  [15, 14, 8, 0],
];
const m = { time, dist: time.map((row) => row.map((t) => t * 300)) };
const van: Vehicle = { id: 'v1', name: '1号車', capacity: 10, start: toMin('15:40'), end: toMin('21:30'), areas: [] };
const order = (idx: number, from: string, to: string, containers = 1): Order => ({
  id: `T-${idx}`, idx, node: idx, area: '', address: '', from: toMin(from), to: toMin(to), containers, service: 3 + containers,
});
const A = order(1, '16:00', '18:00');
const B = order(2, '18:00', '20:00', 2);

test('出発は最初の届け先の指定に合わせる（15:48 発 → 16:00 着）', () => {
  const s = schedule([A], van, m);
  assert.equal(hm(s.depart), '15:48');
  assert.equal(hm(s.visits[0]!.arrive), '16:00');
});

test('指定の時間より早く着いたら待つ（18〜20 時の荷物は 18:00 から）', () => {
  const s = schedule([A, B], van, m);
  assert.deepEqual(s.visits.map((v) => [hm(v.arrive), hm(v.begin), v.wait]), [['16:00', '16:00', 0], ['16:13', '18:00', 107]]);
  assert.equal(hm(s.back), '18:25');
});

test('指定の終わりを過ぎた分が遅れ', () => {
  const C = order(3, '16:00', '16:10');
  const s = schedule([A, C], van, m);
  assert.equal(s.visits[1]!.late, 8); // A を 16:04 に出て C に 16:18
  assert.equal(feasible(s, van), false);
});

test('積載量と戻る期限', () => {
  assert.equal(feasible(schedule([order(2, '18:00', '20:00', 11)], van, m), van), false);
  assert.equal(feasible(schedule([order(2, '21:10', '21:30')], van, m), van), false); // 21:14 に出て 21:34 に戻る（期限 21:30）
  assert.equal(feasible(schedule([A, B], van, m), van), true);
});
