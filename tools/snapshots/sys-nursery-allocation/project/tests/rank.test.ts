import { describe, expect, it } from 'vitest';
import { rank } from '../shared/rank.ts';
import { app } from './helpers.ts';

const order = (apps: ReturnType<typeof app>[]) => rank(apps).map((a) => a.receiptNo);

describe('選考の順番（サンプル市の同点時の優先順位）', () => {
  it('合計指数が高い順', () => {
    expect(order([app(1, { total: 90 }), app(2, { total: 100 })])).toEqual([2, 1]);
  });

  it('合計が同じなら、基準指数が高い方', () => {
    expect(order([app(1, { base: 90, adjust: 5, total: 95 }), app(2, { base: 95, adjust: 0, total: 95 })])).toEqual([2, 1]);
  });

  it('基準指数も同じなら、ひとり親世帯', () => {
    expect(order([app(1), app(2, { singleParent: true })])).toEqual([2, 1]);
  });

  it('ここまで同じなら、所得割額が低い方。最後は受付番号', () => {
    expect(order([app(1, { incomeTax: 120000 }), app(2, { incomeTax: 80000 }), app(3, { incomeTax: 80000 })])).toEqual([2, 3, 1]);
  });
});
