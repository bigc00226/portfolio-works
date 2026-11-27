import { allocate } from '../../shared/allocate.ts';
import { db } from '../db/client.ts';
import { decisions } from '../db/schema.ts';
import { loadRanked, loadSeats } from '../utils/selection.ts';

/** 選考を実行：選考の順番に希望の園を決め、結果を保存する（前の結果は消す） */
export default defineEventHandler(async () => {
  const ranked = await loadRanked();
  const result = allocate(ranked, await loadSeats());
  await db.transaction(async (tx) => {
    await tx.delete(decisions);
    await tx.insert(decisions).values(result.map((d, i) => ({ childId: d.id, rankNo: i + 1, nurseryId: d.nurseryId, prefRank: d.prefRank })));
  });
  const decided = result.filter((d) => d.nurseryId).length;
  console.log(`[選考] ${result.length} 人：内定 ${decided} 人・保留 ${result.length - decided} 人`);
  return { total: result.length, decided };
});
