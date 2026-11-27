import pg from 'pg';

export const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://postgres@127.0.0.1:4752/postgres',
  max: 8,
});
