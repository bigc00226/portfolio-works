// 開発用：データベースを作り直す（マイグレーション → 開発用データ）。DB サーバー（npm run db）に接続して行う
import { readFile } from 'node:fs/promises';
import { db } from '../lib/db.ts';
import { migrate } from '../lib/migrate.ts';

await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
const v = (await db.query<{ server_version: string }>('SHOW server_version')).rows[0].server_version;
console.log(`PostgreSQL ${v}（PGlite）`);
for (const name of await migrate()) console.log(`✓ ${name}`);

await db.query(await readFile('db/seed.sql', 'utf8'));
const n = async (t: string) => (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n;
console.log(`✓ seed.sql（スタイリスト ${await n('stylists')}・メニュー ${await n('menus')}・シフト ${await n('shifts')}・予約 ${await n('bookings')}）`);
await db.end();
