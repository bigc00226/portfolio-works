// 開発サーバー（npm run dev）に、同じ枠の予約を 5 人分同時に送る
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const slot = { menuId: 'cut', stylistId: 'aoi', date: '2026-11-06', start: '11:00' };
const created: number[] = [];

const book = (name: string, phone: string) =>
  fetch(`${BASE}/api/bookings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...slot, name, phone }),
  });

test('同じ枠に 5 人が同時に予約しても、確定するのは 1 件だけ', async (t) => {
  const res = await Promise.all([1, 2, 3, 4, 5].map((i) => book(`テスト ${i}`, `090-0000-000${i}`)));
  for (const r of res) if (r.status === 201) created.push((await r.json()).id);
  t.diagnostic(`201（予約できた）: ${created.length} 件 ${created.map((id) => `#${id}`).join(' ')}`);
  t.diagnostic(`409（先に予約あり）: ${res.filter((r) => r.status === 409).length} 件`);
  assert.equal(created.length, 1);
});

// テストで入った予約は取り消しておく
after(async () => {
  for (const id of created) {
    await fetch(`${BASE}/api/bookings/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'cancelled' }),
    });
  }
});
