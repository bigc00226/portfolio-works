import { UseGuards } from '@nestjs/common';
import { Args, Context, Mutation, Query, Resolver } from '@nestjs/graphql';
import { GraphQLError } from 'graphql';
import { AuthGuard, Roles, RolesGuard } from './auth.js';
import { clock } from './clock.js';
import type { Ctx } from './context.js';
import { DbService } from './db.service.js';
import { CloseResult, Invoice, InvoiceLine } from './models.js';
import { MONTH_SQL, type MonthRow } from './queries.js';
import { invoiceOf, storeMonth } from './royalty.js';

const INVOICE = `id, number, month, franchisee_name AS "franchiseeName", lines, subtotal, tax, total, issued_at AS "issuedAt"`;

@Resolver()
@UseGuards(AuthGuard, RolesGuard)
export class BillingResolver {
  constructor(private readonly db: DbService) {}

  @Mutation(() => CloseResult, { description: '月次の締め（本部）：店舗ごとの売上とロイヤリティを確定し、加盟店ごとに請求書を作る' })
  @Roles('hq')
  closeMonth(@Context() ctx: Ctx, @Args('month') month: string) {
    return this.db.tx(ctx, async (sql) => {
      if ((await sql('SELECT FROM monthly_closes WHERE month = $1 LIMIT 1', [month])).length)
        throw new GraphQLError(`${month} は締め済みです`, { extensions: { code: 'ALREADY_CLOSED' } });
      const stores = await sql<{ id: number; code: string; name: string; franchiseeId: number; franchisee: string }>(
        `SELECT s.id, s.code, s.name, s.franchisee_id AS "franchiseeId", f.name AS franchisee
           FROM stores s JOIN franchisees f ON f.id = s.franchisee_id ORDER BY s.code`,
      );
      const months = (await sql<MonthRow>(MONTH_SQL, [stores.map((s) => s.id), month])).map((r) => storeMonth(r, month));
      const now = clock.now();
      // 店舗ごとの確定（この後、この月の日報は変えられない）
      await sql(
        `INSERT INTO monthly_closes (store_id, month, net_sales, royalty, minimum_applied, closed_by, closed_at)
         SELECT unnest($1::int[]), $2, unnest($3::int[]), unnest($4::int[]), unnest($5::bool[]), $6, $7`,
        [months.map((m) => m.storeId), month, months.map((m) => m.netSales), months.map((m) => m.royalty), months.map((m) => m.minimumApplied), ctx.user.id, now],
      );
      // 加盟店ごとの請求書
      const invoices: Invoice[] = [];
      for (const fid of [...new Set(stores.map((s) => s.franchiseeId))]) {
        const own = stores.filter((s) => s.franchiseeId === fid);
        const lines: InvoiceLine[] = own.map((s) => {
          const m = months.find((x) => x.storeId === s.id)!;
          return { storeCode: s.code, storeName: s.name, netSales: m.netSales, royalty: m.royalty, minimumApplied: m.minimumApplied };
        });
        const { subtotal, tax, total } = invoiceOf(lines.map((l) => l.royalty));
        const number = `FC-${month.replace('-', '')}-${String(fid).padStart(3, '0')}`;
        const [inv] = await sql<Invoice>(
          `INSERT INTO invoices (number, month, franchisee_id, franchisee_name, lines, subtotal, tax, total, issued_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING ${INVOICE}`,
          [number, month, fid, own[0].franchisee, JSON.stringify(lines), subtotal, tax, total, now],
        );
        invoices.push(inv);
      }
      return { month, stores: stores.length, invoices };
    });
  }

  @Query(() => [Invoice], { description: '請求書（本部は全加盟店・オーナーは自社の分）' })
  @Roles('hq', 'owner')
  invoices(@Context() ctx: Ctx, @Args('month') month: string) {
    return this.db.query<Invoice>(ctx, `SELECT ${INVOICE} FROM invoices WHERE month = $1 ORDER BY number`, [month]);
  }
}
