import { dateAt, fromMin, toMin, weekStart } from './time.ts';
import type { Day, ISODate, Shift, Totals } from './types.ts';

/** 法定労働時間：1 日 8 時間・1 週 40 時間（週は日曜始まり） */
export const DAY_LIMIT = 8 * 60;
export const WEEK_LIMIT = 40 * 60;

/** 休憩の下限（労基法 34 条）：労働時間が 6 時間を超えたら 45 分、8 時間を超えたら 60 分 */
export function requiredBreak(work: number): number {
  return work > 8 * 60 ? 60 : work > 6 * 60 ? 45 : 0;
}

/** 深夜（22:00〜5:00） */
export function isNight(m: number): boolean {
  const t = ((m % 1440) + 1440) % 1440;
  return t >= 22 * 60 || t < 5 * 60;
}

/**
 * 勤務を 1 分ずつたどって、労働・休憩・時間外・深夜・法定休日に分ける（打刻どおり、分単位）。
 * 時間外は 1 日 8 時間・1 週 40 時間を超えた分。法定休日（暦日）の労働はどちらにも数えない。
 */
export function classify(shifts: Shift[], legalHoliday: (d: ISODate) => boolean): Day[] {
  const days = new Map<ISODate, Day>();
  const week = new Map<ISODate, number>(); // 週ごとの法定内の労働
  const last = new Map<ISODate, number>();
  for (const s of [...shifts].sort((a, b) => a.start.localeCompare(b.start))) {
    const breaks = s.breaks.map(([a, b]) => [toMin(a), toMin(b)] as const);
    for (let m = toMin(s.start), end = toMin(s.end); m < end; m++) {
      const date = s.date; // 日をまたぐ勤務も、始業時刻の日の 1 日
      const d = days.get(date) ?? { date, start: fromMin(m), end: '', work: 0, breakMin: 0, overtime: 0, night: 0, holiday: 0 };
      days.set(date, d);
      last.set(date, m + 1);
      if (breaks.some(([a, b]) => m >= a && m < b)) { d.breakMin++; continue; }
      d.work++;
      if (isNight(m)) d.night++;
      if (legalHoliday(dateAt(m))) { d.holiday++; continue; }
      const w = weekStart(date);
      if (d.work - d.holiday - d.overtime > DAY_LIMIT || (week.get(w) ?? 0) >= WEEK_LIMIT) d.overtime++;
      else week.set(w, (week.get(w) ?? 0) + 1);
    }
  }
  for (const d of days.values()) d.end = fromMin(last.get(d.date)!);
  return [...days.values()];
}

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

/** 月の合計の端数（昭和 63 年 3 月 14 日 基発 150 号）：1 時間未満は 30 分未満を切り捨て、30 分以上を 1 時間に */
export const round30 = (min: number): number => min - (min % 60) + (min % 60 >= 30 ? 60 : 0);

/** 1 か月の集計：時間外・深夜・休日は日ごとに丸めず、月の合計を丸める */
export function monthTotals(days: Day[]): Totals {
  const overtime = sum(days.map((d) => d.overtime));
  const holiday = sum(days.map((d) => d.holiday));
  return {
    days: days.length,
    work: sum(days.map((d) => d.work)),
    overtime: round30(overtime),
    night: round30(sum(days.map((d) => d.night))),
    holiday: round30(holiday),
    actual: { overtime, holiday },
  };
}
