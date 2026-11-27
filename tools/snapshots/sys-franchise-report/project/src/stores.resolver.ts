import { UseGuards } from '@nestjs/common';
import { Args, Context, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { AuthGuard } from './auth.js';
import type { Ctx } from './context.js';
import { DbService } from './db.service.js';
import { Loaders } from './loaders.js';
import { Franchisee, Store, StoreMonth, User } from './models.js';
import { STORE } from './queries.js';

@Resolver(() => Store)
@UseGuards(AuthGuard)
export class StoresResolver {
  constructor(
    private readonly db: DbService,
    private readonly loaders: Loaders,
  ) {}

  @Query(() => User, { description: 'ログイン中の利用者' })
  me(@Context() ctx: Ctx) {
    return ctx.user;
  }

  @Query(() => [Store], { description: '見える店舗（本部は全店・SV は担当の店・オーナーは自社の店・店長は自店）' })
  stores(@Context() ctx: Ctx) {
    return this.db.query<Store>(ctx, `SELECT ${STORE} FROM stores ORDER BY code`);
  }

  @ResolveField(() => Franchisee)
  franchisee(@Parent() s: Store, @Context() ctx: Ctx) {
    return this.loaders.of(ctx).franchisee.load(s.franchiseeId);
  }

  @ResolveField(() => User, { nullable: true })
  sv(@Parent() s: Store, @Context() ctx: Ctx) {
    return s.svId ? this.loaders.of(ctx).user.load(s.svId) : null;
  }

  @ResolveField(() => StoreMonth, { description: '月の売上とロイヤリティ（month: YYYY-MM）' })
  month(@Parent() s: Store, @Args('month') month: string, @Context() ctx: Ctx) {
    return this.loaders.of(ctx).month(month).load(s.id);
  }
}
