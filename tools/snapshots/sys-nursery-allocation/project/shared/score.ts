import { ADJUST, BASE, type Reason } from './rules.ts';

export type Guardian = { role: string; reason: Reason; hours?: number };
export type Household = {
  guardians: Guardian[]; // 父・母（ひとり親世帯は 1 人）
  singleParent: boolean;
  siblingEnrolled: boolean;
  returnFromLeave: boolean;
  unlicensedCare: boolean;
  grandparentAtHome: boolean;
  incomeTax: number; // 市民税の所得割額（円）
};

/** 保護者 1 人の基準指数 */
export function guardianPoints(g: Guardian): number {
  if (g.reason !== 'work') return BASE[g.reason];
  return BASE.work.find((w) => (g.hours ?? 0) >= w.minHours)?.points ?? 0;
}

/** 世帯の指数：基準指数（父母の合計。ひとり親はいない方を 50）＋ 調整指数 */
export function score(h: Household) {
  const base = h.guardians.reduce((sum, g) => sum + guardianPoints(g), 0) + (h.singleParent ? BASE.absent : 0);
  let adjust = 0;
  for (const key of Object.keys(ADJUST) as (keyof typeof ADJUST)[]) if (h[key]) adjust += ADJUST[key];
  return { base, adjust, total: base + adjust };
}
