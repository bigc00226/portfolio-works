import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseNyukin } from '../src/zengin.ts';

test('振込入金通知：明細の照会番号・勘定日・金額・振込依頼人名と、トレーラの合計', async () => {
  const { deposits, total } = parseNyukin(await readFile('samples/nyukin_20261105.txt'));
  assert.equal(deposits.length, 8);
  const { ref, bookedOn, amount, payer } = deposits[0];
  assert.deepEqual({ ref, bookedOn, amount, payer }, { ref: '000101', bookedOn: '2026-11-05', amount: 330000, payer: 'ｶ)ﾃﾞﾓｼﾖｳｶｲ' });
  assert.equal(total, deposits.reduce((s, d) => s + d.amount, 0));
});
