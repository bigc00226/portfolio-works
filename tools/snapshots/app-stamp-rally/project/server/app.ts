import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { adminPage, stampsCsv } from './admin.ts';
import { clock } from './clock.ts';
import { db } from './db.ts';
import { draw } from './draw.ts';
import { canStamp, tooFast } from './geo.ts';
import { signQr, verifyQr } from './qr.ts';

type Env = { Variables: { userId: string } };
export const app = new Hono<Env>();
if (process.env.NODE_ENV !== 'test') app.use(logger());

/** LINE の利用者：開発中は LIFF のモックの userId をヘッダーで受け取る（本番は ID トークンを LINE の verify API で確かめる） */
app.use('/api/*', async (c, next) => {
  if (c.req.path.startsWith('/api/dev/')) return next();
  const userId = c.req.header('x-line-user');
  if (!userId) return c.json({ error: 'LINE でログインしてください' }, 401);
  await db.query('INSERT INTO users (id, display_name, created_at) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING', [
    userId,
    decodeURIComponent(c.req.header('x-line-name') ?? ''),
    clock.now(),
  ]);
  c.set('userId', userId);
  await next();
});

/** スポットと、自分のスタンプ */
app.get('/api/spots', async (c) => {
  const me = c.get('userId');
  const { rows: spots } = await db.query(
    `SELECT s.id, s.code, s.name, s.radius_m AS radius, min(st.stamped_at) AS "stampedAt", min(st.method) AS method
       FROM spots s LEFT JOIN stamps st ON st.spot_id = s.id AND st.user_id = $1
      GROUP BY s.id ORDER BY s.id`,
    [me],
  );
  const { rows: [n] } = await db.query('SELECT count(*)::int AS count FROM stamps WHERE user_id = $1', [me]);
  const { rows: [entry] } = await db.query('SELECT prize_id FROM entries WHERE user_id = $1', [me]);
  return c.json({ spots, count: n.count, entered: !!entry });
});

/** チェックイン：位置情報（lat・lng・accuracy）か QR コード（qr） */
app.post('/api/checkins', async (c) => {
  const userId = c.get('userId');
  const b = await c.req.json<{ spotId: number; lat?: number; lng?: number; accuracy?: number; qr?: string }>();
  const { rows: [spot] } = await db.query('SELECT id, name, lat, lng, radius_m AS radius FROM spots WHERE id = $1', [b.spotId]);
  if (!spot) return c.json({ status: 'no-spot' }, 404);
  const now = clock.now();
  let method: 'gps' | 'qr';
  if (b.qr) {
    const v = verifyQr(b.qr, now);
    if (!v.ok) return c.json({ status: v.reason }, 422);
    if (v.spotId !== spot.id) return c.json({ status: 'other-spot' }, 422);
    method = 'qr';
  } else {
    const r = canStamp(spot, { lat: Number(b.lat), lng: Number(b.lng), accuracy: Number(b.accuracy) });
    if (r !== 'ok') return c.json({ status: r, accuracy: b.accuracy }, 422);
    method = 'gps';
  }
  // 前のスタンプからの移動が速すぎないか
  const { rows: [prev] } = await db.query(
    `SELECT s.lat, s.lng, st.stamped_at AS at FROM stamps st JOIN spots s ON s.id = st.spot_id
      WHERE st.user_id = $1 ORDER BY st.stamped_at DESC LIMIT 1`,
    [userId],
  );
  if (prev && tooFast(prev, { lat: spot.lat, lng: spot.lng, at: now })) return c.json({ status: 'too-fast' }, 422);
  const ins = await db.query(
    `INSERT INTO stamps (user_id, spot_id, method, lat, lng, accuracy, stamped_at) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id, spot_id) DO NOTHING RETURNING id`,
    [userId, spot.id, method, b.lat ?? null, b.lng ?? null, b.accuracy ?? null, now],
  );
  if (!ins.rowCount) return c.json({ status: 'already', spot: spot.name });
  return c.json({ status: 'stamped', spot: spot.name, method }, 201);
});

/** 抽選に応募 */
app.post('/api/draw', async (c) => c.json(await draw(c.get('userId'), clock.now())));

/** 運営の集計画面と CSV */
app.get('/admin', async (c) => c.html(await adminPage(clock.now())));
app.get('/admin/stamps.csv', async (c) => {
  c.header('content-type', 'text/csv; charset=utf-8');
  c.header('content-disposition', 'attachment; filename="stamps.csv"');
  return c.body(await stampsCsv());
});

/** 開発用：時計を合わせる・スポットの QR コード（本番は掲示物・タブレットに表示） */
if (process.env.NODE_ENV !== 'production') {
  app.post('/api/dev/clock', async (c) => {
    clock.set((await c.req.json<{ at: string }>()).at);
    return c.json({ now: clock.now() });
  });
  app.get('/api/dev/qr/:spot', (c) => c.json({ token: signQr(Number(c.req.param('spot')), new Date(clock.now().getTime() + 10 * 60_000)) }));
}
