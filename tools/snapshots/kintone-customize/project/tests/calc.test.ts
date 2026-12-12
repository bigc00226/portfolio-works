import { describe, expect, test } from 'vitest';
import { lineAmount, totals } from '../src/calc';

describe('明細の金額', () => {
  test('単価 × 数量（値は文字列）', () => {
    expect(lineAmount('12800', '7')).toBe(89600);
  });
  test('どちらかが空なら空', () => {
    expect(lineAmount('', '3')).toBeNull();
    expect(lineAmount('1980', '')).toBeNull();
  });
});

describe('小計・消費税・合計', () => {
  test('10% だけ', () => {
    const t = totals([{ amount: 89600, rate: '10%' }, { amount: 13860, rate: '10%' }]);
    expect(t).toMatchObject({ 小計: 103460, 消費税: 10346, 合計: 113806 });
  });

  test('経理の見本：10% と 8%（軽減税率）が混ざった見積', () => {
    const t = totals([
      { amount: 89600, rate: '10%' }, // 事務用チェア 12,800 × 7
      { amount: 13860, rate: '10%' }, // デスクマット 1,980 × 7
      { amount: 3174, rate: '8%' }, // ミネラルウォーター 1,058 × 3
      { amount: 5960, rate: '8%' }, // コーヒー豆 2,980 × 2
    ]);
    expect(t.税率ごと['10%']).toEqual({ 対象: 103460, 消費税: 10346 });
    expect(t.税率ごと['8%']).toEqual({ 対象: 9134, 消費税: 730 });
    expect(t.消費税).toBe(11076);
    expect(t.合計).toBe(123670);
  });
});
