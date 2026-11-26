// 開発サーバー（npm run dev）に、同じ段の承認を「本人」と「代理」から同時に送る
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL ?? 'http://localhost:4640';
/** 社員として API を呼ぶ（開発用ユーザーの cookie） */
const post = (path: string, user: string, body: object) =>
  fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie: `dev_user=${user}` }, body: JSON.stringify(body) });
const created: number[] = [];

test('本人（佐藤部長）と代理（加藤次長）が同時に承認しても、段は 1 つだけ進む', async (t) => {
  // 120 万円の物品購入を 5 件：課長 → 部長（11/10 は出張中で代理あり）→ 経理。課長が承認して部長の段へ
  for (let i = 1; i <= 5; i++) {
    const { id } = await (await post('/api/requests', 'nakamura', { category: 'purchase', title: `テスト：同時承認 ${i}`, amount: 1_200_000, reason: 'テスト' })).json();
    created.push(id);
    await post(`/api/requests/${id}/act`, 'yamada', { action: 'approve' });
  }
  // 部長の段を、本人と代理が同時に承認
  const res = await Promise.all(created.flatMap((id) => [
    post(`/api/requests/${id}/act`, 'sato', { action: 'approve' }),
    post(`/api/requests/${id}/act`, 'kato', { action: 'approve' }),
  ]));
  t.diagnostic(`200（承認できた）: ${res.filter((r) => r.status === 200).length} 件`);
  t.diagnostic(`409（先に処理済み）: ${res.filter((r) => r.status === 409).length} 件`);

  const rows = await Promise.all(created.map(async (id) => (await fetch(`${BASE}/api/requests/${id}`)).json()));
  for (const r of rows) {
    t.diagnostic(`${r.no}: ${r.current_step} 段目・${r.status === 'approved' ? '決裁済み' : '承認中'}・部長の段の承認 ${r.steps[1].actions.length} 件`);
  }
  const skipped = rows.filter((r) => r.current_step !== 3 || r.status !== 'in_progress');
  assert.equal(skipped.length, 0, `経理の段を飛ばした申請：${skipped.map((r) => r.no).join(' ')}`);
});

// テストで作った申請は、経理（鈴木）が却下して片付ける（終わっているものはそのまま）
after(async () => {
  for (const id of created) await post(`/api/requests/${id}/act`, 'suzuki', { action: 'reject', comment: 'テストの片付け' });
});
