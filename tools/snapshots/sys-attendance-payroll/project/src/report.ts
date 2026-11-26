import { check36, type Check } from './agreement36.ts';
import * as repo from './db.ts';
import { toShifts } from './shifts.ts';
import { addDays, addMonths, weekStart } from './time.ts';
import type { Day, MonthRecord, Staff, Totals } from './types.ts';
import { classify, monthTotals, requiredBreak } from './worktime.ts';

export type DayRow = Day & { plan: string; breakShort: boolean };
export type Row = { staff: Staff; days: DayRow[]; t: Totals; records: MonthRecord[]; checks: Check[] };

/** 36 協定の対象期間の初月（4 月） */
export const agreementStart = (month: string): string =>
  `${Number(month.slice(5)) >= 4 ? month.slice(0, 4) : Number(month.slice(0, 4)) - 1}-04`;

/** 1 か月の勤怠（全員）。週 40 時間の判定のため、月初めの週は前月の分の勤務から数える */
export async function monthReport(month: string): Promise<Row[]> {
  const first = `${month}-01`;
  const next = `${addMonths(month, 1)}-01`;
  const from = weekStart(first);
  const [staff, plans, punches, past] = await Promise.all([
    repo.staff(), repo.schedules(from, next), repo.punches(from, addDays(next, 1)), repo.records(agreementStart(month), month),
  ]);
  const { shifts } = toShifts(punches);
  return staff.map((s) => {
    const plan = plans.get(s.id) ?? new Map<string, string>();
    const days = classify(shifts.filter((x) => x.staffId === s.id), (d) => plan.get(d) === '法休')
      .filter((d) => d.date >= first && d.date < next)
      .map((d) => ({ ...d, plan: plan.get(d.date) ?? '', breakShort: d.breakMin < requiredBreak(d.work) }));
    const t = monthTotals(days);
    const records = [...(past.get(s.id) ?? []), { month, overtime: t.actual.overtime, holiday: t.actual.holiday }];
    return { staff: s, days, t, records, checks: check36(records) };
  });
}
