import { afterEach, expect, test, vi } from 'vitest';
import { isPast, todayJst } from '../src/date';

afterEach(() => vi.useRealTimers());

test('今日の日付は過去ではない（日本時間の昼）', () => {
  vi.useFakeTimers({ now: new Date('2026-11-09T12:05:00+09:00') });
  expect(isPast('2026-11-09')).toBe(false);
  expect(isPast('2026-11-08')).toBe(true);
});

test('日本時間の 0 時〜9 時（UTC ではまだ前の日）', () => {
  expect(todayJst(new Date('2026-11-09T07:30:00+09:00'))).toBe('2026-11-09');
});
