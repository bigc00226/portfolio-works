import { PGlite } from '@electric-sql/pglite';
import type { MonthRecord, Punch, Staff } from './types.ts';

/** PostgreSQL（開発環境は PGlite・データは ./data/pg） */
export const db = new PGlite(process.env.DATA_DIR ?? './data/pg');

export async function staff(): Promise<Staff[]> {
  const { rows } = await db.query<Staff>('SELECT id, name, employment, hourly FROM staff ORDER BY id');
  return rows;
}

/** シフト表：職員 → 日付 → 早番・日勤・遅番・夜勤・明け・短時間・休・法休 */
export async function schedules(from: string, to: string): Promise<Map<string, Map<string, string>>> {
  const { rows } = await db.query<{ staff_id: string; day: string; shift: string }>(
    `SELECT staff_id, to_char(day, 'YYYY-MM-DD') AS day, shift FROM schedules WHERE day >= $1 AND day < $2`,
    [from, to],
  );
  const out = new Map<string, Map<string, string>>();
  for (const r of rows) {
    const m = out.get(r.staff_id) ?? new Map<string, string>();
    m.set(r.day, r.shift);
    out.set(r.staff_id, m);
  }
  return out;
}

/** 打刻（期間 [from, to)） */
export async function punches(from: string, to: string): Promise<Punch[]> {
  const { rows } = await db.query<{ staff_id: string; at: string; kind: Punch['kind'] }>(
    `SELECT staff_id, to_char(at, 'YYYY-MM-DD"T"HH24:MI') AS at, kind FROM punches WHERE at >= $1 AND at < $2 ORDER BY staff_id, at`,
    [from, to],
  );
  return rows.map((r) => ({ staffId: r.staff_id, at: r.at, kind: r.kind }));
}

/** 締めた月の実績（36 協定の判定用、月 [from, to)） */
export async function records(from: string, to: string): Promise<Map<string, MonthRecord[]>> {
  const { rows } = await db.query<{ staff_id: string; month: string; overtime_min: number; holiday_min: number }>(
    'SELECT staff_id, month, overtime_min, holiday_min FROM monthly_records WHERE month >= $1 AND month < $2 ORDER BY staff_id, month',
    [from, to],
  );
  const out = new Map<string, MonthRecord[]>();
  for (const r of rows) out.set(r.staff_id, [...(out.get(r.staff_id) ?? []), { month: r.month, overtime: r.overtime_min, holiday: r.holiday_min }]);
  return out;
}
