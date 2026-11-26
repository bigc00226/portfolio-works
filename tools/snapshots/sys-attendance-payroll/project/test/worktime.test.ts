import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays } from '../src/time.ts';
import type { Shift } from '../src/types.ts';
import { classify, monthTotals, requiredBreak } from '../src/worktime.ts';

/** 勤務（出勤より前の時刻は翌日） */
const shift = (date: string, start: string, end: string, rest?: [string, string]): Shift => {
  const at = (t: string) => `${t < start ? addDays(date, 1) : date}T${t}`;
  return { staffId: 'K001', date, start: at(start), end: at(end), breaks: rest ? [[at(rest[0]), at(rest[1])]] : [] };
};
const noHoliday = () => false;

test('休憩：6 時間ちょうどは不要・6 時間超は 45 分・8 時間超は 60 分', () => {
  assert.deepEqual([360, 361, 480, 481].map(requiredBreak), [0, 45, 45, 60]);
});

test('日勤 8:30〜17:30（休憩 60 分）は 8 時間・時間外なし', () => {
  const [d] = classify([shift('2026-10-05', '08:30', '17:30', ['12:00', '13:00'])], noHoliday);
  assert.deepEqual([d?.work, d?.breakMin, d?.overtime, d?.night], [480, 60, 0, 0]);
});

test('夜勤 22:00〜7:00：深夜は 22:00〜5:00 から休憩を除いた分', () => {
  const t = monthTotals(classify([shift('2026-10-06', '22:00', '07:00', ['02:00', '03:00'])], noHoliday));
  assert.deepEqual([t.work, t.night, t.overtime], [480, 360, 0]);
});

test('1 日 8 時間を超えた分が時間外（1 分単位）', () => {
  const [d] = classify([shift('2026-10-05', '08:30', '18:47', ['12:00', '13:00'])], noHoliday);
  assert.equal(d?.overtime, 77);
});

test('1 週 40 時間を超えた分も時間外（日曜始まり）', () => {
  const week = ['05', '06', '07', '08', '09', '10'].map((d) => shift(`2026-10-${d}`, '08:30', '17:30', ['12:00', '13:00']));
  assert.deepEqual(classify(week, noHoliday).map((d) => d.overtime), [0, 0, 0, 0, 0, 480]);
});

test('法定休日の労働は休日労働（時間外・週 40 時間に数えない）', () => {
  const days = ['04', '05', '06', '07', '08', '09'].map((d) => shift(`2026-10-${d}`, '08:30', '17:30', ['12:00', '13:00']));
  const res = classify(days, (d) => d === '2026-10-04');
  assert.deepEqual(res.map((d) => [d.holiday, d.overtime]), [[480, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]);
});

test('時間外は日ごとに丸めない（月の合計を 30 分単位で）', () => {
  const days = classify(['05', '06', '07'].map((d) => shift(`2026-10-${d}`, '08:30', '17:44', ['12:00', '13:00'])), noHoliday);
  assert.deepEqual(days.map((d) => d.overtime), [14, 14, 14]);
  assert.equal(monthTotals(days).overtime, 60); // 42 分 → 1 時間
});

test('日をまたぐ夜勤は始業日の 1 日（急変対応で 9:30 まで）', () => {
  const days = classify([shift('2026-10-13', '22:00', '09:30', ['02:00', '03:00'])], noHoliday);
  assert.deepEqual(days.map((d) => [d.date, d.work, d.overtime, d.night]), [['2026-10-13', 630, 150, 360]]);
});
