import { addBusinessDays, addDays, businessDaysBetween, daysBetween } from './calendar.ts';
import type { ISODate, Item, Lot, Suggestion } from './types.ts';

/** 安全係数（サービス率 95%） */
export const Z_95 = 1.65;
/** 発注サイクル：週 1 回 → 発注点に 5 営業日分を足して発注 */
export const CYCLE_DAYS = 5;
/** 出荷実績の集計期間（直近 8 週） */
export const HISTORY_DAYS = 56;

/** 1 営業日あたりの出荷の平均と標準偏差（標本） */
export function demandStats(daily: number[]): { mean: number; sd: number } {
  const n = daily.length;
  if (n === 0) return { mean: 0, sd: 0 };
  const mean = daily.reduce((a, b) => a + b, 0) / n;
  const v = n > 1 ? daily.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : 0;
  return { mean, sd: Math.sqrt(v) };
}

/** 安全在庫 = 安全係数 × 標準偏差 × √リードタイム */
export function safetyStock(sd: number, leadDays: number, z = Z_95): number {
  return Math.ceil(z * sd * Math.sqrt(leadDays));
}

/** 発注点 = 平均 × リードタイム + 安全在庫 */
export function reorderPoint(mean: number, leadDays: number, safety: number): number {
  return Math.ceil(mean * leadDays) + safety;
}

/** 納品予定日：リードタイムは営業日で数える */
export function arrivalDate(orderDate: ISODate, leadDays: number): ISODate {
  return addBusinessDays(orderDate, leadDays);
}

/** 有効在庫：その日に得意先へ出せる（最低残存日数を満たす）ロットの合計 */
export function usableQty(lots: Lot[], item: Item, day: ISODate): number {
  return lots
    .filter((l) => l.sku === item.sku && daysBetween(day, l.bestBefore) >= item.minRemainDays)
    .reduce((a, l) => a + l.qty, 0);
}

/** 発注提案：有効在庫 + 発注残が発注点を下回ったら、発注点 + 5 営業日分まで（ケース単位に切り上げ） */
export function suggest(item: Item, daily: number[], usable: number, onOrderCases: number, leadDays: number): Suggestion {
  const { mean, sd } = demandStats(daily);
  const safety = safetyStock(sd, leadDays);
  const rop = reorderPoint(mean, leadDays, safety);
  const position = usable + onOrderCases * item.caseQty;
  const need = position < rop ? rop + Math.ceil(mean * CYCLE_DAYS) - position : 0;
  const cases = Math.max(0, Math.ceil(need / item.caseQty));
  return { sku: item.sku, usable, mean, safety, reorderPoint: rop, cases };
}

/** 出荷実績（日付 → 数）を集計期間の営業日の並びに（出荷のない日は 0） */
export function dailySeries(byDay: Map<ISODate, number> | undefined, day: ISODate): number[] {
  return businessDaysBetween(addDays(day, -HISTORY_DAYS), day).map((d) => byDay?.get(d) ?? 0);
}
