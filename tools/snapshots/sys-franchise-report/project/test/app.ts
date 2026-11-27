import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';

/** テスト用の DB（db.setup.ts）につないだアプリ */
export async function startApp() {
  process.env.DATABASE_URL = 'postgres://postgres@127.0.0.1:4752/postgres';
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  await app.init();
  return app;
}

/** GraphQL を、開発用ユーザー（ログイン ID）として */
export const gql = (app: INestApplication, login: string, query: string, variables: Record<string, unknown> = {}) =>
  request(app.getHttpServer()).post('/graphql').set('x-dev-user', login).send({ query, variables });
