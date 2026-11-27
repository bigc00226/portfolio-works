import { serve } from '@hono/node-server';
import { app } from './app.ts';

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 4751) }, (info) => {
  console.log(`API: http://localhost:${info.port}（運営の集計：/admin）`);
});
