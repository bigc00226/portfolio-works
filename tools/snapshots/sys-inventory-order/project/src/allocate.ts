import { daysBetween } from './calendar.ts';
import type { ISODate, Lot } from './types.ts';

export type Pick = { lotNo: string; qty: number; bestBefore: ISODate };

/**
 * 出荷の引当：賞味期限の早いロットから（FEFO）。
 * 納品日に最低残存日数を満たさないロットは使わない。足りない数は short。
 */
export function allocate(lots: Lot[], qty: number, deliveryDate: ISODate, minRemainDays: number): { picks: Pick[]; short: number } {
  const usable = lots
    .filter((l) => daysBetween(deliveryDate, l.bestBefore) >= minRemainDays)
    .sort((a, b) => a.bestBefore.localeCompare(b.bestBefore) || a.lotNo.localeCompare(b.lotNo));
  const picks: Pick[] = [];
  let left = qty;
  for (const lot of usable) {
    if (left === 0) break;
    const take = Math.min(lot.qty, left);
    if (take > 0) picks.push({ lotNo: lot.lotNo, qty: take, bestBefore: lot.bestBefore });
    left -= take;
  }
  return { picks, short: left };
}
