import { daysOf, invoiceOf, royaltyOf } from './royalty.js';

describe('royaltyOf（税抜売上 × 4%・最低額 80,000 円）', () => {
  it('売上 × 4%、円未満は切り捨て', () => {
    expect(royaltyOf(3_456_789, 31, 31)).toEqual({ royalty: 138_271, minimumApplied: false });
  });

  it('4% が最低額に届かない月は 80,000 円', () => {
    expect(royaltyOf(1_850_000, 31, 31)).toEqual({ royalty: 80_000, minimumApplied: true });
  });

  it('ちょうど 200 万円なら 4% と最低額が同じ（最低額の適用ではない）', () => {
    expect(royaltyOf(2_000_000, 31, 31)).toEqual({ royalty: 80_000, minimumApplied: false });
  });

  it('月の途中に開店した店は、最低額を日割り（10/16 開店：31 日のうち 16 日）', () => {
    const { inMonth, open } = daysOf('2026-10', '2026-10-16');
    expect([inMonth, open]).toEqual([31, 16]);
    expect(royaltyOf(900_000, inMonth, open)).toEqual({ royalty: 41_290, minimumApplied: true });
  });
});

describe('invoiceOf（消費税 10%）', () => {
  it('消費税は請求書ごとに 1 回だけ切り捨て（明細ごとだと 13,827 + 9,641 = 23,468 円）', () => {
    expect(invoiceOf([138_275, 96_415])).toEqual({ subtotal: 234_690, tax: 23_469, total: 258_159 });
  });
});
