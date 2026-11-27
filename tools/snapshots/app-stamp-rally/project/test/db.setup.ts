import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { readdirSync, readFileSync } from 'node:fs';

/** テスト用の DB：メモリ上の PGlite を 4753 番で起動し、マイグレーションと開発用データを入れる */
export default async function setup() {
  const db = await PGlite.create();
  for (const f of readdirSync('db/migrations').sort()) await db.exec(readFileSync(`db/migrations/${f}`, 'utf8'));
  await db.exec(readFileSync('db/seed.sql', 'utf8'));
  const server = new PGLiteSocketServer({ db, port: 4753, maxConnections: 8 });
  await server.start();
  return async () => {
    await server.stop();
    await db.close();
  };
}
