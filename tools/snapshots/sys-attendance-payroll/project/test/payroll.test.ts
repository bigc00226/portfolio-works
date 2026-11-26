import assert from 'node:assert/strict';
import { test } from 'node:test';
import { payrollCsv, premiumPay } from '../src/payroll.ts';
import type { Staff, Totals } from '../src/types.ts';

const staff: Staff = { id: 'K099', name: 'テスト 職員', employment: '正職員', hourly: 1600 };
const totals = (t: Partial<Totals>): Totals => ({ days: 22, work: 0, overtime: 0, night: 0, holiday: 0, actual: { overtime: 0, holiday: 0 }, ...t });

test('割増賃金：時間外 1.25 倍・60 時間超は 1.5 倍・深夜 0.25 倍・休日 1.35 倍', () => {
  const pay = premiumPay(staff, totals({ overtime: 72 * 60, night: 6 * 60, holiday: 8 * 60 }));
  assert.deepEqual(pay, { overtime: 148_800, night: 2_400, holiday: 17_280 });
});

test('円未満は四捨五入', () => {
  assert.equal(premiumPay({ ...staff, hourly: 1255 }, totals({ overtime: 30 })).overtime, 784); // 784.375
});

test('給与ソフト用 CSV：BOM・CRLF・時間は h:mm', () => {
  const csv = payrollCsv('2026-10', [{ staff, t: totals({ work: 176 * 60 + 30, overtime: 61 * 60 }) }]);
  assert.ok(csv.startsWith('﻿対象月,職員番号,氏名'));
  assert.equal(csv.split('\r\n')[1], '2026-10,K099,テスト 職員,正職員,22,176:30,60:00,1:00,0:00,0:00,122400,0,0');
});
