import { db } from './db.ts';

const PRIZE = 1;

/** 8 か所そろった人の抽選（1 人 1 回）。当選数は景品の上限（cap）まで */
export async function draw(userId: string, now: Date) {
  const rate = Number(process.env.WIN_RATE ?? 0.3);
  const { rows: [c] } = await db.query(
    'SELECT (SELECT count(DISTINCT spot_id) FROM stamps WHERE user_id = $1)::int AS mine, (SELECT count(*) FROM spots)::int AS spots',
    [userId],
  );
  if (c.mine < c.spots) return { status: 'incomplete', count: c.mine };
  const entry = await db.query('INSERT INTO entries (user_id, drawn_at) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING user_id', [userId, now]);
  if (!entry.rowCount) return { status: 'already' };
  if (Math.random() >= rate) return { status: 'lose' };
  // 当選数を 1 つ増やす：上限に届いていないときだけ（1 本の UPDATE で確かめて増やす）
  const won = await db.query('UPDATE prizes SET won = won + 1 WHERE id = $1 AND won < cap RETURNING name', [PRIZE]);
  if (!won.rowCount) return { status: 'lose', soldOut: true };
  await db.query('UPDATE entries SET prize_id = $1 WHERE user_id = $2', [PRIZE, userId]);
  return { status: 'win', prize: won.rows[0].name };
}
