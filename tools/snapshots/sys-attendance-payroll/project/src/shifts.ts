import { dateOf } from './time.ts';
import type { Punch, Shift } from './types.ts';

/** 打刻（出勤・休憩入・休憩戻・退勤）を 1 回ずつの勤務にまとめる。勤務の日付は出勤した日 */
export function toShifts(punches: Punch[]): { shifts: Shift[]; errors: string[] } {
  const shifts: Shift[] = [];
  const errors: string[] = [];
  let cur: Shift | null = null;
  let rest: string | null = null;
  const sorted = [...punches].sort((a, b) => a.staffId.localeCompare(b.staffId) || a.at.localeCompare(b.at));
  for (const p of sorted) {
    if (cur && cur.staffId !== p.staffId) {
      errors.push(`${cur.staffId} ${cur.start}：退勤の打刻がありません`);
      cur = null;
    }
    if (p.kind === '出勤') {
      if (cur) errors.push(`${p.staffId} ${cur.start}：退勤の打刻がありません`);
      cur = { staffId: p.staffId, date: dateOf(p.at), start: p.at, end: p.at, breaks: [] };
      rest = null;
    } else if (!cur) {
      errors.push(`${p.staffId} ${p.at}：出勤の打刻がありません（${p.kind}）`);
    } else if (p.kind === '休憩入') {
      rest = p.at;
    } else if (p.kind === '休憩戻') {
      if (rest) cur.breaks.push([rest, p.at]);
      rest = null;
    } else {
      cur.end = p.at;
      shifts.push(cur);
      cur = null;
    }
  }
  if (cur) errors.push(`${cur.staffId} ${cur.start}：退勤の打刻がありません`);
  return { shifts, errors };
}
