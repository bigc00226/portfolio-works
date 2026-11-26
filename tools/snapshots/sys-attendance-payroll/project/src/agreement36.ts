import type { MonthRecord } from './types.ts';

/** 36 協定（特別条項つき）の上限（分）。対象期間 2026-04-01〜2027-03-31、起算日は毎月 1 日 */
export const LIMIT = {
  month: 45 * 60,        // 時間外：月 45 時間（原則）
  year: 360 * 60,        // 時間外：年 360 時間（原則）
  monthTotal: 100 * 60,  // 時間外 + 休日：月 100 時間未満
  average: 80 * 60,      // 時間外 + 休日：2〜6 か月平均 80 時間以内
  yearSpecial: 720 * 60, // 時間外：年 720 時間以内
  overMonths: 6,         // 月 45 時間を超えられるのは年 6 か月まで
};

export type Check = { level: 'warn' | 'over'; label: string };

const h = (min: number): string => (min / 60).toFixed(1).replace(/\.0$/, '');

/** 判定する月の時点の結果（records：対象期間の初月からその月まで、古い順。実労働の分） */
export function check36(records: MonthRecord[]): Check[] {
  const cur = records.at(-1);
  if (!cur) return [];
  const total = (r: MonthRecord) => r.overtime + r.holiday;
  const out: Check[] = [];
  const times = records.filter((r) => r.overtime > LIMIT.month).length;
  if (cur.overtime > LIMIT.month) out.push({ level: times > LIMIT.overMonths ? 'over' : 'warn', label: `月 45 時間超（年 ${times} 回目）` });
  if (total(cur) >= LIMIT.monthTotal) out.push({ level: 'over', label: `月 ${h(total(cur))} 時間（100 時間未満）` });
  for (let n = 2; n <= Math.min(6, records.length); n++) {
    const avg = records.slice(-n).reduce((a, r) => a + total(r), 0) / n;
    if (avg > LIMIT.average) { out.push({ level: 'over', label: `${n} か月平均 ${h(avg)} 時間（80 時間以内）` }); break; }
  }
  const year = records.reduce((a, r) => a + r.overtime, 0);
  if (year > LIMIT.yearSpecial) out.push({ level: 'over', label: `年 ${h(year)} 時間（720 時間以内）` });
  else if (year > LIMIT.year) out.push({ level: 'warn', label: `年 ${h(year)} 時間（360 時間超・特別条項）` });
  return out;
}
