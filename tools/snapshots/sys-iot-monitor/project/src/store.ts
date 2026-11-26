import { PGlite } from '@electric-sql/pglite';
import { mkdirSync, readFileSync } from 'node:fs';
import type { Alert, Reading, Sensor } from './types.ts';

/** PostgreSQL（開発環境は PGlite・データは ./data/pg） */
mkdirSync('data', { recursive: true });
export const db = new PGlite(process.env.DATA_DIR ?? './data/pg');
await db.exec(readFileSync('db/schema.sql', 'utf8'));

const iso = (ms: number) => new Date(ms).toISOString();
const queue: Reading[] = [];

/** 測定値はためておいて、250 ms ごとに 1 回の INSERT でまとめて書く（1 件ずつでは追いつかない） */
export function save(r: Reading): void {
  queue.push(r);
}
setInterval(async () => {
  if (queue.length === 0) return;
  const rows = queue.splice(0, queue.length);
  const values = rows.map((_, i) => `($${i * 4 + 1}, $${i * 4 + 2}, $${i * 4 + 3}, $${i * 4 + 4})`).join(', ');
  await db.query(`INSERT INTO readings VALUES ${values} ON CONFLICT DO NOTHING`, rows.flatMap((r) => [r.machine, r.sensor, iso(r.ts), r.value]));
}, 250);

/** 1 分ごとに間引いた値（最小・最大・平均） */
export interface Bucket {
  t: number;
  min: number;
  max: number;
  avg: number;
}

export async function series(machine: string, sensor: Sensor, from: number, to: number): Promise<Bucket[]> {
  const { rows } = await db.query<{ t: Date; min: number; max: number; avg: number }>(
    `SELECT date_bin('1 minute', ts, $3::timestamptz) AS t, min(value) AS min, max(value) AS max, avg(value) AS avg
       FROM readings WHERE machine = $1 AND sensor = $2 AND ts >= $3 AND ts < $4
      GROUP BY 1 ORDER BY 1`,
    [machine, sensor, iso(from), iso(to)],
  );
  return rows.map((r) => ({ t: r.t.getTime(), min: r.min, max: r.max, avg: r.avg }));
}

/** 測定値のある時間帯 */
export async function range(): Promise<{ from: number; to: number } | null> {
  const { rows } = await db.query<{ first: Date | null; last: Date | null }>('SELECT min(ts) AS first, max(ts) AS last FROM readings');
  const r = rows[0];
  return r?.first && r.last ? { from: r.first.getTime(), to: r.last.getTime() } : null;
}

export async function saveAlert(a: Alert & { id?: number }): Promise<void> {
  const end = a.end == null ? null : iso(a.end);
  if (a.id == null) {
    const { rows } = await db.query<{ id: number }>(
      'INSERT INTO alerts (machine, sensor, kind, started_at, ended_at, peak) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [a.machine, a.sensor, a.kind, iso(a.start), end, a.peak],
    );
    a.id = rows[0]!.id;
  } else {
    await db.query('UPDATE alerts SET ended_at = $2, peak = $3 WHERE id = $1', [a.id, end, a.peak]);
  }
}

export async function alerts(machine?: string): Promise<Alert[]> {
  const { rows } = await db.query<{ machine: string; sensor: Sensor; kind: Alert['kind']; started_at: Date; ended_at: Date | null; peak: number }>(
    `SELECT machine, sensor, kind, started_at, ended_at, peak FROM alerts ${machine ? 'WHERE machine = $1' : ''} ORDER BY started_at DESC`,
    machine ? [machine] : [],
  );
  return rows.map((r) => ({ machine: r.machine, sensor: r.sensor, kind: r.kind, start: r.started_at.getTime(), end: r.ended_at?.getTime() ?? null, peak: r.peak }));
}

/** 再生（シミュレーター）を始めるとき：その時間帯の測定値と警報を消す */
export async function clear(from: number, to: number): Promise<void> {
  queue.length = 0;
  await db.query('DELETE FROM readings WHERE ts >= $1 AND ts < $2', [iso(from), iso(to)]);
  await db.query('DELETE FROM alerts WHERE started_at >= $1 AND started_at < $2', [iso(from), iso(to)]);
}
