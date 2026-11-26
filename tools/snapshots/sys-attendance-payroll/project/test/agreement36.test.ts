import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check36 } from '../src/agreement36.ts';

/** 月の実績（時間 → 分） */
const rec = (month: string, overtime: number, holiday = 0) => ({ month, overtime: overtime * 60, holiday: holiday * 60 });
const months = (...hours: number[]) => hours.map((h, i) => rec(`m${i + 1}`, h));

test('月 45 時間を超えた月は特別条項（年 6 回まで）', () => {
  assert.deepEqual(check36(months(50, 40, 52, 55, 49, 58, 47)), [{ level: 'warn', label: '月 45 時間超（年 6 回目）' }]);
  assert.equal(check36(months(50, 46, 52, 55, 49, 58, 47))[0]?.level, 'over'); // 7 回目
});

test('時間外 + 休日は月 100 時間未満（100 時間ちょうどは上限超え）', () => {
  const over = check36([rec('2026-10', 40, 60)]).filter((c) => c.level === 'over');
  assert.deepEqual(over.map((c) => c.label), ['月 100 時間（100 時間未満）']);
});

test('2〜6 か月平均 80 時間以内（80 時間ちょうどは可）', () => {
  assert.deepEqual(check36([rec('2026-09', 30, 50), rec('2026-10', 30, 50)]), []);
  assert.deepEqual(check36([rec('2026-09', 35, 50), rec('2026-10', 26, 50)]), [{ level: 'over', label: '2 か月平均 80.5 時間（80 時間以内）' }]);
});

test('年 360 時間を超えたら特別条項・720 時間を超えたら上限超え', () => {
  assert.deepEqual(check36(months(44, 44, 44, 44, 44, 44, 44, 44, 45)), [{ level: 'warn', label: '年 397 時間（360 時間超・特別条項）' }]);
  assert.ok(check36(months(...Array<number>(12).fill(61))).some((c) => c.level === 'over' && c.label === '年 732 時間（720 時間以内）'));
});
