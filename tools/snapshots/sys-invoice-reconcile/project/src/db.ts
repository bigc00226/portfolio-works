import pg from 'pg';

/** PostgreSQL への接続先（開発では PGlite のサーバー：npm run db） */
const url = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5432/postgres';

// PGlite は 1 セッションのデータベースなので、接続は 1 本
export const db = new pg.Pool({ connectionString: url, max: 1 });
// DB サーバーの再起動などで切れた接続は捨て、次の問い合わせで張り直す
db.on('error', (e) => console.error('PostgreSQL:', e.message));

/** トランザクション：fn が失敗したらすべて取り消す */
export async function transaction<T>(fn: (tx: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await db.connect();
  try {
    await c.query('BEGIN');
    const result = await fn(c);
    await c.query('COMMIT');
    return result;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
