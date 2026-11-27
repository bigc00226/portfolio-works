import { asc } from 'drizzle-orm';
import { seatKey } from '../../shared/allocate.ts';
import { toApplicant } from '../../shared/applicant.ts';
import { rank } from '../../shared/rank.ts';
import { db } from '../db/client.ts';
import { children, households, seats } from '../db/schema.ts';

/** 申込者を選考の順番に（指数とクラスは、その場で基準から計算） */
export async function loadRanked() {
  const hs = new Map((await db.select().from(households)).map((h) => [h.id, h]));
  const kids = await db.select().from(children).orderBy(asc(children.receiptNo));
  return rank(kids.map((c) => toApplicant(c, hs.get(c.householdId)!)));
}

/** 園 × クラスの受け入れ可能数 */
export async function loadSeats() {
  return Object.fromEntries((await db.select().from(seats)).map((s) => [seatKey(s.nurseryId, s.classAge), s.vacancies]));
}
