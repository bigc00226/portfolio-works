import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv, toJournal } from '../src/journal.ts';

const base = { no: 1, date: '2026-11-05', ref: '000102', customer: 'サンプル工業株式会社' };

test('仕訳：伝票ごとに借方と貸方の合計が一致する（振込手数料・過入金も）', () => {
  for (const s of [
    { ...base, amount: 219560, fee: 440, excess: 0, lines: [{ invoiceId: 'INV-2610-004', amount: 220000 }] },
    { ...base, amount: 100000, fee: 0, excess: 1000, lines: [{ invoiceId: 'INV-2610-005', amount: 99000 }] },
  ]) {
    const rows = toJournal(s);
    const dr = rows.reduce((t, r) => t + (r.dr?.[2] ?? 0), 0);
    const cr = rows.reduce((t, r) => t + (r.cr?.[2] ?? 0), 0);
    assert.equal(dr, cr);
  }
});

test('CSV：見出しの行と、金額は円の整数のまま', () => {
  const csv = toCsv(toJournal({ ...base, amount: 330000, fee: 0, excess: 0, lines: [{ invoiceId: 'INV-2610-001', amount: 330000 }] }));
  assert.match(csv, /^伝票番号,日付,借方勘定科目/);
  assert.match(csv, /,330000,売掛金,サンプル工業株式会社,330000,/);
});
