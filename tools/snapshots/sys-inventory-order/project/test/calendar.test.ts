import assert from 'node:assert/strict';
import { test } from 'node:test';
import { businessDaysBetween, isBusinessDay } from '../src/calendar.ts';

test('土日・祝日は営業日ではない', () => {
  assert.equal(isBusinessDay('2026-11-01'), false); // 日曜
  assert.equal(isBusinessDay('2026-11-03'), false); // 文化の日
  assert.equal(isBusinessDay('2026-11-04'), true);
});

test('シルバーウィークをまたぐ集計期間', () => {
  assert.deepEqual(businessDaysBetween('2026-09-18', '2026-09-28'), ['2026-09-18', '2026-09-24', '2026-09-25']);
});
