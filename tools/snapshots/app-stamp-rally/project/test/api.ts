import { app } from '../server/app.ts';

/** API を LINE の利用者（userId）として呼ぶ（サーバーを起動せずに Hono の app へ直接） */
export const post = (path: string, userId: string, body: unknown = {}) =>
  app.request(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-line-user': userId }, body: JSON.stringify(body) });
