import { db } from '../server/db.ts';
import { post } from './api.ts';

describe('抽選の当選数の上限', () => {
  it('8 か所そろった 20 人が同時に応募しても、当選は上限の 5 人まで', async () => {
    await db.query('UPDATE prizes SET won = 0, cap = 5 WHERE id = 1');
    const users = Array.from({ length: 20 }, (_, i) => `U-test-draw-${String(i + 1).padStart(2, '0')}`);
    await db.query('INSERT INTO users (id, created_at) SELECT unnest($1::text[]), now()', [users]);
    await db.query(
      `INSERT INTO stamps (user_id, spot_id, method, stamped_at)
       SELECT u, s, 'qr', now() FROM unnest($1::text[]) AS u CROSS JOIN generate_series(1, 8) AS s`,
      [users],
    );
    const res = await Promise.all(users.map((u) => post('/api/draw', u))); // WIN_RATE=1：上限までは全員が当たる
    const wins = (await Promise.all(res.map((r) => r.json()))).filter((r) => r.status === 'win').length;
    const { rows: [p] } = await db.query('SELECT won FROM prizes WHERE id = 1');
    expect({ 当選の返事: wins, 景品の当選数: p.won }).toEqual({ 当選の返事: 5, 景品の当選数: 5 });
  });
});
