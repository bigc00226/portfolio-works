import { eq } from 'drizzle-orm';
import { db } from '../../db/client.ts';
import { decisions, nurseries } from '../../db/schema.ts';
import { loadRanked } from '../../utils/selection.ts';

/** 入所内定通知書の中身（内定した子どもだけ） */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id');
  const child = (await loadRanked()).find((a) => a.id === id);
  const [d] = id ? await db.select().from(decisions).where(eq(decisions.childId, id)) : [];
  if (!child || !d?.nurseryId) throw createError({ statusCode: 404, statusMessage: '内定の通知はありません' });
  const [nursery] = await db.select().from(nurseries).where(eq(nurseries.id, d.nurseryId));
  return { child, nursery, prefRank: d.prefRank, today: useRuntimeConfig().today || new Date().toISOString().slice(0, 10) };
});
