import { Logger } from '@nestjs/common';
import { Plugin } from '@nestjs/apollo';
import type { ApolloServerPlugin, GraphQLRequestListener } from '@apollo/server';
import type { Request } from 'express';

export type Role = 'hq' | 'sv' | 'owner' | 'manager';

export interface AppUser {
  id: number;
  login: string;
  name: string;
  role: Role;
  franchiseeId: number | null;
  storeId: number | null;
}

/** 1 リクエストの文脈：誰が（AuthGuard が入れる）・SQL を何本流したか */
export interface Ctx {
  req: Request;
  user: AppUser;
  sql: { count: number };
}

export const createContext = ({ req }: { req: Request }) => ({ req, sql: { count: 0 } });

/** 開発用：GraphQL 1 回あたりの SQL の本数をログと extensions に出す（N+1 に気づけるように） */
@Plugin()
export class SqlCountPlugin implements ApolloServerPlugin<Ctx> {
  private readonly logger = new Logger('SQL');

  async requestDidStart(): Promise<GraphQLRequestListener<Ctx>> {
    const t0 = performance.now();
    return {
      willSendResponse: async ({ contextValue, operationName, response }) => {
        const n = contextValue.sql.count;
        const ms = Math.round(performance.now() - t0);
        this.logger.log(`${operationName ?? 'query'} (${contextValue.user?.role ?? '-'}) SQL ${n} 本 / ${ms} ms`);
        if (response.body.kind === 'single') {
          response.body.singleResult.extensions = { ...response.body.singleResult.extensions, sql: n, ms };
        }
      },
    };
  }
}
