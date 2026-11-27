import { BadRequestException, UseGuards } from '@nestjs/common';
import { Args, Context, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { AuthGuard, Roles, RolesGuard } from './auth.js';
import { clock, today } from './clock.js';
import type { Ctx } from './context.js';
import { DbService } from './db.service.js';
import { DailyReport, DailyReportInput } from './models.js';

const REPORT = `id, store_id AS "storeId", to_char(business_date, 'YYYY-MM-DD') AS "businessDate",
  net_sales AS "netSales", customers, note, updated_at AS "updatedAt"`;

@Resolver(() => DailyReport)
@UseGuards(AuthGuard, RolesGuard)
export class ReportsResolver {
  constructor(private readonly db: DbService) {}

  @Query(() => [DailyReport], { description: '月の日報（見える店舗の分だけ。storeId で 1 店に絞る）' })
  dailyReports(
    @Context() ctx: Ctx,
    @Args('month') month: string,
    @Args('storeId', { type: () => Int, nullable: true }) storeId?: number,
  ) {
    return this.db.query<DailyReport>(
      ctx,
      `SELECT ${REPORT} FROM daily_reports
        WHERE to_char(business_date, 'YYYY-MM') = $1 AND ($2::int IS NULL OR store_id = $2)
        ORDER BY business_date DESC, store_id`,
      [month, storeId ?? null],
    );
  }

  @Mutation(() => DailyReport, { description: '日報の提出・修正（店長が自店の分を）' })
  @Roles('manager')
  async submitDailyReport(@Context() ctx: Ctx, @Args('input') input: DailyReportInput) {
    if (input.netSales < 0 || input.customers < 0) throw new BadRequestException('売上・客数は 0 以上です');
    if (input.businessDate > today()) throw new BadRequestException('先の日付の日報は出せません');
    const [row] = await this.db.query<DailyReport>(
      ctx,
      `INSERT INTO daily_reports (store_id, business_date, net_sales, customers, note, submitted_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (store_id, business_date) DO UPDATE
         SET net_sales = EXCLUDED.net_sales, customers = EXCLUDED.customers, note = EXCLUDED.note,
             submitted_by = EXCLUDED.submitted_by, updated_at = EXCLUDED.updated_at
       RETURNING ${REPORT}`,
      [ctx.user.storeId, input.businessDate, input.netSales, input.customers, input.note ?? null, ctx.user.id, clock.now()],
    );
    return row;
  }
}
