import { db } from '../db/client.ts';
import { decisions, nurseries, seats } from '../db/schema.ts';
import { loadRanked } from '../utils/selection.ts';

/** 選考結果：順番・内定の園（第何希望）・保留、園 × クラスの受け入れ可能数 */
export default defineEventHandler(async () => {
  const [ranked, ds, ns, ss] = await Promise.all([loadRanked(), db.select().from(decisions), db.select().from(nurseries), db.select().from(seats)]);
  const byChild = new Map(ds.map((d) => [d.childId, d]));
  return { rows: ranked.map((a, i) => ({ rankNo: i + 1, ...a, decision: byChild.get(a.id) ?? null })), nurseries: ns, seats: ss, ran: ds.length > 0 };
});
