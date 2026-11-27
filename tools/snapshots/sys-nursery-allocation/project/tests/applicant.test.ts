import { describe, expect, it } from 'vitest';
import { ageOn, toApplicant } from '../shared/applicant.ts';
import type { Household } from '../shared/score.ts';

const household: Household = {
  guardians: [{ role: '父', reason: 'work', hours: 160 }, { role: '母', reason: 'work', hours: 120 }],
  singleParent: false, siblingEnrolled: true, returnFromLeave: false, unlicensedCare: false, grandparentAtHome: false, incomeTax: 98000,
};
const child = (birth: string) => ({ id: 'C1', householdId: 'H1', receiptNo: 1, name: '', birth, appliedOn: '2026-11-10', prefs: [], together: false });

describe('申込者：指数と入所するクラス', () => {
  it('基準指数は父母の合計（160 時間 50 ＋ 120 時間 45）、調整はきょうだい在園 ＋5', () => {
    expect(toApplicant(child('2025-06-01'), household)).toMatchObject({ base: 95, adjust: 5, total: 100 });
  });

  it('11 月生まれ：申込日（11/10）は 0 歳でも、2027 年 4 月 1 日に 1 歳 → 1 歳児クラス', () => {
    expect(toApplicant(child('2025-11-20'), household).classAge).toBe(1);
  });

  it('4 月 1 日生まれは、その日に 1 つ上（2025-04-01 生まれ → 2 歳児クラス）', () => {
    expect(ageOn('2025-04-01', '2027-04-01')).toBe(2);
    expect(toApplicant(child('2025-04-02'), household).classAge).toBe(1);
  });
});
