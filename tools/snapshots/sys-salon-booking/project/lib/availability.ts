/** 時刻の範囲（その日の 0 時からの分） */
export type Range = { start: number; end: number };

/**
 * 予約できる開始時刻の一覧（分）。
 * シフトの中に収まり、休憩・ほかの予約と重ならない枠だけを step 分ごとに出す。
 */
export function availableStarts(shift: Range, busy: Range[], minutes: number, step = 30): number[] {
  const starts: number[] = [];
  for (let t = shift.start; t + minutes <= shift.end; t += step) {
    const end = t + minutes;
    if (busy.some((b) => b.start < end && t < b.end)) continue;
    starts.push(t);
  }
  return starts;
}

/** 分 → "HH:mm" */
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** "HH:mm" → 分 */
export const toMinutes = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};
