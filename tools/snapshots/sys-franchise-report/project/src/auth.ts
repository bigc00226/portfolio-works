import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import type { Ctx, Role } from './context.js';
import { DbService } from './db.service.js';

const ctxOf = (context: ExecutionContext) => GqlExecutionContext.create(context).getContext<Ctx>();

/** ログイン：開発では x-dev-user ヘッダーのログイン ID で利用者を決める（本番は SSO のトークンを検証する） */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly db: DbService) {}

  async canActivate(context: ExecutionContext) {
    const ctx = ctxOf(context);
    if (ctx.user) return true;
    const login = ctx.req.header('x-dev-user');
    const user = login ? await this.db.userByLogin(login) : null;
    if (!user) throw new UnauthorizedException('ログインしていません');
    ctx.user = user;
    return true;
  }
}

const LABEL: Record<Role, string> = { hq: '本部', sv: 'SV', owner: 'オーナー', manager: '店長' };

/** その操作ができる役割 */
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>('roles', [context.getHandler(), context.getClass()]);
    if (!roles) return true;
    const { user } = ctxOf(context);
    if (!roles.includes(user.role)) throw new ForbiddenException(`この操作は ${roles.map((r) => LABEL[r]).join('・')} だけです`);
    return true;
  }
}
