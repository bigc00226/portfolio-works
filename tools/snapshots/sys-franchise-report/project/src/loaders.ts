import { Injectable } from '@nestjs/common';
import DataLoader from 'dataloader';
import type { Ctx } from './context.js';
import { DbService } from './db.service.js';
import { Franchisee, StoreMonth, User } from './models.js';
import { MONTH_SQL, type MonthRow } from './queries.js';
import { storeMonth } from './royalty.js';

/** keys と同じ順に並べる（DataLoader は keys の順の結果を待っている） */
const inOrder = <T>(keys: readonly number[], rows: T[], id: (r: T) => number) =>
  keys.map((k) => rows.find((r) => id(r) === k) ?? null);

/** リクエストごとの DataLoader：同じ種類の読み込みを 1 本の SQL にまとめる（N+1 の対策） */
@Injectable()
export class Loaders {
  private readonly perRequest = new WeakMap<Ctx, ReturnType<Loaders['create']>>();

  constructor(private readonly db: DbService) {}

  of(ctx: Ctx) {
    if (!this.perRequest.has(ctx)) this.perRequest.set(ctx, this.create(ctx));
    return this.perRequest.get(ctx)!;
  }

  create(ctx: Ctx) {
    const months = new Map<string, DataLoader<number, StoreMonth | null>>();
    return {
      franchisee: new DataLoader<number, Franchisee | null>(async (ids) =>
        inOrder(ids, await this.db.query<Franchisee>(ctx, 'SELECT id, name FROM franchisees WHERE id = ANY($1)', [ids]), (f) => f.id)),
      user: new DataLoader<number, User | null>(async (ids) =>
        inOrder(ids, await this.db.query<User>(ctx, 'SELECT id, name, role FROM users WHERE id = ANY($1)', [ids]), (u) => u.id)),
      month: (month: string) => {
        if (!months.has(month))
          months.set(month, new DataLoader(async (ids: readonly number[]) =>
            inOrder(ids, (await this.db.query<MonthRow>(ctx, MONTH_SQL, [ids, month])).map((r) => storeMonth(r, month)), (m) => m.storeId)));
        return months.get(month)!;
      },
    };
  }
}
