import { db } from '../server/db.ts';
import { post } from './api.ts';

describe('スタンプの二度押し', () => {
  it('同じスポットで 2 回同時に押しても、スタンプは 1 個', async () => {
    const here = { spotId: 2, lat: 30.0021, lng: 140.0034, accuracy: 8 }; // 足湯ひろば
    const res = await Promise.all([post('/api/checkins', 'U-test-tap', here), post('/api/checkins', 'U-test-tap', here)]);
    const { rows } = await db.query("SELECT count(*)::int AS n FROM stamps WHERE user_id = 'U-test-tap'");
    expect(rows[0].n).toBe(1);
    expect(res.map((r) => r.status).sort()).toEqual([200, 201]);
  });
});
