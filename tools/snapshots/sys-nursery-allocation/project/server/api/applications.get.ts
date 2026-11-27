import { db } from '../db/client.ts';
import { nurseries } from '../db/schema.ts';
import { loadRanked } from '../utils/selection.ts';

/** 申込と指数（選考の順番） */
export default defineEventHandler(async () => {
  const [ranked, ns] = await Promise.all([loadRanked(), db.select().from(nurseries)]);
  return { applicants: ranked.map((a, i) => ({ rankNo: i + 1, ...a })), nurseries: ns };
});
