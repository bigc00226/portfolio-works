import { db } from './db.ts';
import { availableStarts, hhmm, type Range } from './availability.ts';

/** timestamptz の列を、日本時間のその日の 0 時からの分に */
const jstMinutes = (col: string) =>
  `(extract(hour FROM ${col} AT TIME ZONE 'Asia/Tokyo') * 60 + extract(minute FROM ${col} AT TIME ZONE 'Asia/Tokyo'))::int`;

/** スタイリストのその日の空き枠（"HH:mm" の一覧） */
export async function freeStarts(stylistId: string, date: string, minutes: number): Promise<string[]> {
  const shift = (await db.query<{ s: number; e: number }>(
    `SELECT (extract(epoch FROM start_time) / 60)::int AS s, (extract(epoch FROM end_time) / 60)::int AS e
       FROM shifts WHERE stylist_id = $1 AND work_date = $2`,
    [stylistId, date],
  )).rows[0];
  if (!shift) return [];
  const busy = (await db.query<Range>(
    `SELECT ${jstMinutes('starts_at')} AS start, ${jstMinutes('ends_at')} AS "end" FROM blocks
      WHERE stylist_id = $1 AND (starts_at AT TIME ZONE 'Asia/Tokyo')::date = $2
     UNION ALL
     SELECT ${jstMinutes('starts_at')}, ${jstMinutes('ends_at')} FROM bookings
      WHERE stylist_id = $1 AND status = 'confirmed' AND (starts_at AT TIME ZONE 'Asia/Tokyo')::date = $2`,
    [stylistId, date],
  )).rows;
  return availableStarts({ start: shift.s, end: shift.e }, busy, minutes).map(hhmm);
}
