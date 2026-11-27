import { FISCAL_YEAR } from './rules.ts';
import { score, type Household } from './score.ts';

/** 申込（子ども 1 人ずつ） */
export type ChildRow = {
  id: string;
  householdId: string;
  receiptNo: number; // 受付番号
  name: string;
  birth: string; // 生年月日（YYYY-MM-DD）
  appliedOn: string; // 申込日
  prefs: string[]; // 第 1〜第 5 希望の園
  together: boolean; // きょうだい同時入所を希望（全員か、誰も入らないか）
};
export type Applicant = ChildRow & {
  classAge: number; // 0〜5 歳児クラス
  base: number;
  adjust: number;
  total: number;
  singleParent: boolean;
  siblingEnrolled: boolean;
  incomeTax: number;
};

/** date の時点の満年齢（4 月 1 日生まれは、4 月 1 日にはもう 1 つ上） */
export function ageOn(birth: string, date: string): number {
  const [by, bm, bd] = birth.split('-').map(Number);
  const [y, m, d] = date.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** 申込と世帯 → 選考に使う申込者（入所するクラスと指数） */
export function toApplicant(c: ChildRow, h: Household): Applicant {
  return {
    ...c,
    classAge: ageOn(c.birth, `${FISCAL_YEAR}-04-01`), // 入所する年度の 4 月 1 日の年齢でクラスを決める
    ...score(h),
    singleParent: h.singleParent,
    siblingEnrolled: h.siblingEnrolled,
    incomeTax: h.incomeTax,
  };
}
