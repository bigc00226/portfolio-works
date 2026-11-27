import type { Applicant } from './applicant.ts';

export type Seats = Record<string, number>; // 「園:クラス」→ 受け入れ可能数
export type Decision = { id: string; nurseryId: string | null; prefRank: number | null };
export const seatKey = (nurseryId: string, classAge: number) => `${nurseryId}:${classAge}`;

/**
 * 利用調整（指数優先）：選考の順番に 1 人ずつ、第 1 希望から順に空きのある園に決める。
 * きょうだい同時入所の希望は、同じ園に全員が入れるときだけ（全員か、誰も入らないか）
 */
export function allocate(ranked: Applicant[], seats: Seats): Decision[] {
  const left: Seats = { ...seats };
  const decided = new Map<string, Decision>();
  for (const app of ranked) {
    if (decided.has(app.id)) continue;
    // 同時入所の希望：同じ世帯で希望している子をまとめて決める
    const group = app.together ? ranked.filter((a) => a.together && a.householdId === app.householdId) : [app];
    const fits = (n: string) => {
      const need: Seats = {};
      for (const c of group) need[seatKey(n, c.classAge)] = (need[seatKey(n, c.classAge)] ?? 0) + 1;
      return Object.entries(need).every(([k, count]) => (left[k] ?? 0) >= count);
    };
    const pick = app.prefs.findIndex(fits);
    for (const c of group) {
      if (pick >= 0) left[seatKey(app.prefs[pick], c.classAge)]--;
      decided.set(c.id, { id: c.id, nurseryId: pick >= 0 ? app.prefs[pick] : null, prefRank: pick >= 0 ? pick + 1 : null });
    }
  }
  return ranked.map((a) => decided.get(a.id)!);
}
