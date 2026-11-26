import type { Org, User } from './org.ts';

export type Category = 'purchase' | 'contract' | 'travel';
export const CATEGORY: Record<Category, string> = { purchase: '物品購入', contract: '契約', travel: '出張' };

/** 承認者（不在の人の段には代理も入る：本人か代理のどちらかが承認すればよい） */
export type Approver = { user: User; deputyFor?: User };
/** 承認ルートの段。one：誰か 1 人の承認で次へ、all：全員の承認で次へ（合議） */
export type Step = { no: number; label: string; kind: 'one' | 'all'; approvers: Approver[] };

export type RouteInput = { applicantId: string; category: Category; amount: number; date: string };

/** 稟議規程（docs/requirements.md）の金額の基準 */
export const MANAGER_LIMIT = 1_000_000; // 100 万円以上は部長
export const DIRECTOR_LIMIT = 3_000_000; // 300 万円以上は取締役

/** 申請の内容から、承認ルート（段の並び）を組み立てる */
export function buildRoute(input: RouteInput, org: Org): Step[] {
  const me = org.user(input.applicantId);
  const steps: Omit<Step, 'no'>[] = [];
  /** 1 人の段：その日に不在なら、代理も承認できる */
  const one = (label: string, u: User) => {
    const d = org.deputyOf(u, input.date);
    steps.push({ label, kind: 'one', approvers: d ? [{ user: u }, { user: d, deputyFor: u }] : [{ user: u }] });
  };

  // 1. 所属課の課長
  const chief = org.chiefOf(me);
  if (chief.id !== me.id) one('課長', chief); // 自分の申請は自分で承認しない
  // 2. 100 万円以上・契約・課長自身の申請は部長
  if (input.amount >= MANAGER_LIMIT || input.category === 'contract' || chief.id === me.id) one('部長', org.headOf(me));
  // 3. 物品購入・契約は経理。契約は法務との合議（全員の承認）
  if (input.category !== 'travel') {
    const members = input.category === 'contract' ? [org.byRole('accounting'), org.byRole('legal')] : [org.byRole('accounting')];
    steps.push({ label: members.length > 1 ? '合議（経理・法務）' : '経理', kind: 'all', approvers: members.map((user) => ({ user })) });
  }
  // 4. 300 万円以上は取締役
  if (input.amount >= DIRECTOR_LIMIT) one('取締役', org.byRole('director'));
  return steps.map((s, i) => ({ no: i + 1, ...s }));
}
