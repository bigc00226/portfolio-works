import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { Pool } from 'pg';
import type { AppUser, Ctx } from './context.js';

/** SQL を 1 本流す（トランザクションの中で） */
export type Sql = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

/** データベースが断った書き込み → GraphQL のエラー（コードつき） */
const dbError = (e: unknown) =>
  (e as { code?: string }).code === 'FC001'
    ? new GraphQLError((e as Error).message, { extensions: { code: 'MONTH_CLOSED' } })
    : e;

@Injectable()
export class DbService implements OnModuleDestroy {
  private readonly pool = new Pool({
    connectionString: process.env.DATABASE_URL ?? 'postgres://postgres@127.0.0.1:4751/postgres',
    max: 4,
  });

  /** SQL が 1 本だけのとき */
  query<T = Record<string, unknown>>(ctx: Ctx, text: string, params: unknown[] = []) {
    return this.tx(ctx, (sql) => sql<T>(text, params));
  }

  /**
   * ログイン中の利用者として 1 つのトランザクションを実行する。
   * 誰が問い合わせているかを set_config で PostgreSQL に渡し、行レベルセキュリティ（RLS）が見せる行を決める。
   */
  async tx<T>(ctx: Ctx, fn: (sql: Sql) => Promise<T>): Promise<T> {
    const u = ctx.user;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL ROLE fc_app'); // アプリ用のロール（テーブルの所有者・スーパーユーザーではない）
      await client.query(
        `SELECT set_config('app.role', $1, true), set_config('app.user_id', $2, true),
                set_config('app.franchisee_id', $3, true), set_config('app.store_id', $4, true)`,
        [u.role, String(u.id), String(u.franchiseeId ?? ''), String(u.storeId ?? '')],
      );
      const sql: Sql = async (text, params = []) => {
        ctx.sql.count++;
        return (await client.query(text, params)).rows;
      };
      const out = await fn(sql);
      await client.query('COMMIT');
      return out;
    } catch (e) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw dbError(e);
    } finally {
      client.release();
    }
  }

  /** ログインの確認（利用者の表だけ・RLS の外） */
  async userByLogin(login: string): Promise<AppUser | null> {
    const { rows } = await this.pool.query(
      `SELECT id, login, name, role, franchisee_id AS "franchiseeId", store_id AS "storeId" FROM users WHERE login = $1`,
      [login],
    );
    return rows[0] ?? null;
  }

  onModuleDestroy() {
    return this.pool.end();
  }
}
