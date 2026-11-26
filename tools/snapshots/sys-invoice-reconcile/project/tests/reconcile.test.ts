import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../src/reconcile.ts';

const inv = (id: string, open: number, dueOn = '2026-10-31') => ({ id, open, dueOn });

test('請求 1 件と一致すれば消込', () => {
  const p = plan(330000, [inv('A', 330000), inv('B', 99000, '2026-11-30')]);
  assert.equal(p.status, 'matched');
  assert.deepEqual(p.options[0].lines, [{ invoiceId: 'A', amount: 330000 }]);
});

test('まとめ払い：組み合わせが 1 通りなら消込、2 通りなら担当者が選ぶ', () => {
  assert.equal(plan(143000, [inv('A', 88000), inv('B', 55000), inv('C', 77000, '2026-11-30')]).status, 'matched');
  const p = plan(165000, [inv('A', 55000), inv('B', 110000), inv('C', 66000, '2026-11-30'), inv('D', 99000, '2026-11-30')]);
  assert.equal(p.status, 'review');
  assert.equal(p.options.length, 2);
});

test('一部入金・過入金は、古い請求から充てる案を付けて確認へ', () => {
  assert.equal(plan(300000, [inv('A', 440000)]).note, '一部入金（A の残り 140,000 円）');
  assert.deepEqual(plan(100000, [inv('A', 99000)]).options[0], { lines: [{ invoiceId: 'A', amount: 99000 }], fee: 0, excess: 1000 });
});

test('先方が振込手数料を差し引いた入金は、手数料を付けて消込', () => {
  const p = plan(219560, [inv('A', 220000), inv('B', 99000, '2026-11-30')]);
  assert.equal(p.status, 'matched');
  assert.equal(p.options[0].fee, 440);
});
