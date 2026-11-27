import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.ts';

// 開発用の PostgreSQL（PGlite を pglite-server で起動：npm run db）
const url = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:4701/postgres';
export const db = drizzle(new pg.Pool({ connectionString: url, max: 4 }), { schema });
