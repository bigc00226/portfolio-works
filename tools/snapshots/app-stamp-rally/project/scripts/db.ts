/**
 * 開発用 DB（npm run db で起動した PGlite）の準備
 *   npm run db:reset    テーブルを作り直して開発用データを入れる
 *   npm run db:migrate  まだのマイグレーションだけ流す
 */
import pg from 'pg';
import { readdirSync, readFileSync } from 'node:fs';

const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres@127.0.0.1:4752/postgres' });
await db.connect();

async function migrate() {
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const done = new Set((await db.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
  for (const f of readdirSync('db/migrations').filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(f)) continue;
    await db.query(readFileSync(`db/migrations/${f}`, 'utf8'));
    await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
    console.log(`migrated ${f}`);
  }
}

if (process.argv[2] === 'reset') {
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate();
  await db.query(readFileSync('db/seed.sql', 'utf8'));
  const { rows } = await db.query('SELECT (SELECT count(*) FROM spots) AS spots, (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM stamps) AS stamps');
  console.log(`seed: スポット ${rows[0].spots}・参加者 ${rows[0].users} 人・スタンプ ${rows[0].stamps} 個`);
} else {
  await migrate();
}
await db.end();
