import type { ISODate } from './types.ts';

/** 2026 年の国民の祝日（内閣府）・振替休日・国民の休日 */
export const HOLIDAYS = new Set<ISODate>([
  '2026-01-01', '2026-01-12', '2026-02-11', '2026-02-23', '2026-03-20', '2026-04-29',
  '2026-05-03', '2026-05-04', '2026-05-05', '2026-05-06', '2026-07-20', '2026-08-11',
  '2026-09-21', '2026-09-22', '2026-09-23', '2026-10-12', '2026-11-03', '2026-11-23',
]);

const DAY = 86_400_000;
const toTime = (d: ISODate) => Date.parse(d + 'T00:00:00Z');
const fromTime = (t: number): ISODate => new Date(t).toISOString().slice(0, 10);

export const addDays = (d: ISODate, n: number): ISODate => fromTime(toTime(d) + n * DAY);
export const daysBetween = (from: ISODate, to: ISODate): number => Math.round((toTime(to) - toTime(from)) / DAY);

/** 営業日：土日・祝日以外 */
export function isBusinessDay(d: ISODate): boolean {
  const w = new Date(toTime(d)).getUTCDay();
  return w !== 0 && w !== 6 && !HOLIDAYS.has(d);
}

/** d の翌日から数えて n 営業日目 */
export function addBusinessDays(d: ISODate, n: number): ISODate {
  let day = d;
  for (let left = n; left > 0; ) {
    day = addDays(day, 1);
    if (isBusinessDay(day)) left--;
  }
  return day;
}

/** from から to の前日までの営業日（出荷実績の集計期間） */
export function businessDaysBetween(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d < to; d = addDays(d, 1)) if (isBusinessDay(d)) out.push(d);
  return out;
}
