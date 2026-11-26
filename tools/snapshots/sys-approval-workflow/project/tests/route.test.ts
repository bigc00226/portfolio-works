// 承認ルートの組み立て（lib/route.ts）の単体テスト：稟議規程（docs/requirements.md）の例
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRoute, type RouteInput, type Step } from '../lib/route.ts';
import { makeOrg } from '../lib/org.ts';

const org = makeOrg(
  [
    { id: 'nakamura', name: '中村', title: '担当', role: 'staff', dept_id: 'sales', section_id: 'sales1' },
    { id: 'yamada', name: '山田', title: '課長', role: 'chief', dept_id: 'sales', section_id: 'sales1' },
    { id: 'kato', name: '加藤', title: '次長', role: 'deputy_head', dept_id: 'sales', section_id: null },
    { id: 'sato', name: '佐藤', title: '部長', role: 'head', dept_id: 'sales', section_id: null },
    { id: 'suzuki', name: '鈴木', title: '経理課', role: 'accounting', dept_id: 'admin', section_id: 'acct' },
    { id: 'takahashi', name: '高橋', title: '法務課', role: 'legal', dept_id: 'admin', section_id: 'legal' },
    { id: 'tanaka', name: '田中', title: '取締役', role: 'director', dept_id: null, section_id: null },
  ],
  [{ user_id: 'sato', starts_on: '2026-11-09', ends_on: '2026-11-13', deputy_id: 'kato', reason: '出張' }],
);
/** 中村さん（担当）の申請。日付は佐藤部長が出張していない 11/2 */
const route = (o: Partial<RouteInput>) => buildRoute({ applicantId: 'nakamura', category: 'purchase', amount: 0, date: '2026-11-02', ...o }, org);
/** 段を「ラベル:承認者」の文字にする（代理は「(代理)」） */
const show = (steps: Step[]) => steps.map((s) => `${s.label}:${s.approvers.map((a) => a.user.name + (a.deputyFor ? '(代理)' : '')).join('・')}`);

test('50 万円の物品購入：課長 → 経理', () => {
  assert.deepEqual(show(route({ amount: 500_000 })), ['課長:山田', '経理:鈴木']);
});

test('ちょうど 100 万円の物品購入：部長も入る', () => {
  assert.deepEqual(show(route({ amount: 1_000_000 })), ['課長:山田', '部長:佐藤', '経理:鈴木']);
});

test('契約：部長と、経理・法務の合議（全員の承認）', () => {
  const steps = route({ category: 'contract', amount: 800_000 });
  assert.deepEqual(show(steps), ['課長:山田', '部長:佐藤', '合議（経理・法務）:鈴木・高橋']);
  assert.equal(steps[2].kind, 'all');
});

test('300 万円以上は取締役が決裁', () => {
  assert.deepEqual(show(route({ category: 'contract', amount: 3_500_000 })), ['課長:山田', '部長:佐藤', '合議（経理・法務）:鈴木・高橋', '取締役:田中']);
});

test('部長の出張中（11/9〜11/13）は、代理の次長も承認できる', () => {
  assert.deepEqual(show(route({ amount: 1_200_000, date: '2026-11-10' })), ['課長:山田', '部長:佐藤・加藤(代理)', '経理:鈴木']);
});

test('課長自身の申請は、自分では承認せず部長へ', () => {
  assert.deepEqual(show(route({ applicantId: 'yamada', category: 'travel', amount: 86_400 })), ['部長:佐藤']);
});
