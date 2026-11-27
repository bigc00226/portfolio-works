import type { StoreMonth } from './models.js';
import type { MonthRow } from './queries.js';

/**
 * ロイヤリティ（加盟契約・架空）
 *   税抜売上 × 4.0%、円未満は切り捨て。1 店あたり月 80,000 円を最低額とする。
 *   月の途中に開店した店は、最低額を営業できた日数で日割り（円未満は切り捨て）。
 */
export const PLAN = { rateBp: 400, minimum: 80_000 } as const;

export function royaltyOf(netSales: number, daysInMonth: number, daysOpen: number) {
  const byRate = Math.floor((netSales * PLAN.rateBp) / 10_000);
  const minimum = Math.floor((PLAN.minimum * daysOpen) / daysInMonth);
  return byRate >= minimum ? { royalty: byRate, minimumApplied: false } : { royalty: minimum, minimumApplied: true };
}

/** 請求書：消費税 10% は明細ごとではなく、請求書ごとに 1 回だけ端数を切り捨てる */
export function invoiceOf(royalties: number[]) {
  const subtotal = royalties.reduce((a, b) => a + b, 0);
  const tax = Math.floor((subtotal * 10) / 100);
  return { subtotal, tax, total: subtotal + tax };
}

/** 'YYYY-MM' の日数と、そのうち営業できた日数（開店日から） */
export function daysOf(month: string, openedOn: string) {
  const [y, m] = month.split('-').map(Number);
  const inMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (openedOn <= `${month}-01`) return { inMonth, open: inMonth };
  if (openedOn.slice(0, 7) > month) return { inMonth, open: 0 };
  return { inMonth, open: inMonth - Number(openedOn.slice(8, 10)) + 1 };
}

/** 月の合計の行 → GraphQL の StoreMonth（ロイヤリティを計算して） */
export function storeMonth(r: MonthRow, month: string): StoreMonth {
  const { inMonth, open } = daysOf(month, r.openedOn);
  return { ...r, month, ...royaltyOf(r.netSales, inMonth, open) };
}
