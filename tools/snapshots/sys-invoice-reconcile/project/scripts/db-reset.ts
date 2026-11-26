// 開発用：データベースを作り直す（マイグレーション → 開発用データ）。DB サーバー（npm run db）に接続して行う
import { readFile } from 'node:fs/promises';
import { db } from '../src/db.ts';
import { migrate } from '../src/migrate.ts';
import { yen } from '../src/text.ts';

await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
const v = (await db.query<{ server_version: string }>('SHOW server_version')).rows[0].server_version;
console.log(`PostgreSQL ${v}（PGlite）`);
for (const name of await migrate()) console.log(`✓ ${name}`);

await db.query(await readFile('db/seed.sql', 'utf8'));
const one = async (sql: string) => (await db.query<{ n: number }>(sql)).rows[0].n;
console.log(`✓ seed.sql（得意先 ${await one('SELECT count(*)::int AS n FROM customers')}・過去の振込名義 ${await one('SELECT count(*)::int AS n FROM payer_aliases')}・未消込の請求 ${await one('SELECT count(*)::int AS n FROM invoices')} 件 ${yen(await one('SELECT sum(amount)::int AS n FROM invoices'))} 円）`);
await db.end();
