// まだ適用していないマイグレーションを適用する
import { db } from '../lib/db.ts';
import { migrate } from '../lib/migrate.ts';

const applied = await migrate();
console.log(applied.length ? applied.map((n) => `✓ ${n}`).join('\n') : 'すべて適用済みです');
await db.end();
