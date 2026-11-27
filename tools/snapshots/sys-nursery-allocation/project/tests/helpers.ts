import type { Applicant } from '../shared/applicant.ts';

/** テスト用の申込者（受付番号から、ほかは普通の値） */
export const app = (receiptNo: number, o: Partial<Applicant> = {}): Applicant => ({
  id: `C${receiptNo}`,
  householdId: `H${receiptNo}`,
  receiptNo,
  name: `テスト${receiptNo}`,
  birth: '2025-06-01',
  appliedOn: '2026-11-01',
  prefs: ['N1', 'N2'],
  together: false,
  classAge: 1,
  base: 90,
  adjust: 0,
  total: 90,
  singleParent: false,
  siblingEnrolled: false,
  incomeTax: 100000,
  ...o,
});
