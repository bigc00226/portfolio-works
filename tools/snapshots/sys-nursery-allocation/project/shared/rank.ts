import type { Applicant } from './applicant.ts';

type Cmp = (a: Applicant, b: Applicant) => number;

/** サンプル市の同点時の優先順位：上から順に比べ、差がついたところで決まる */
export const TIE_CHAIN: [string, Cmp][] = [
  ['合計指数が高い', (a, b) => b.total - a.total],
  ['基準指数が高い', (a, b) => b.base - a.base],
  ['ひとり親世帯', (a, b) => Number(b.singleParent) - Number(a.singleParent)],
  ['きょうだいが在園', (a, b) => Number(b.siblingEnrolled) - Number(a.siblingEnrolled)],
  ['市民税の所得割額が低い', (a, b) => a.incomeTax - b.incomeTax],
  ['受付番号が早い', (a, b) => a.receiptNo - b.receiptNo],
];

/** 選考の順番（1 番目の人から、希望の園を順に見ていく） */
export function rank<T extends Applicant>(apps: T[]): T[] {
  return [...apps].sort((a, b) => {
    for (const [, cmp] of TIE_CHAIN) {
      const d = cmp(a, b);
      if (d !== 0) return d;
    }
    return 0;
  });
}
