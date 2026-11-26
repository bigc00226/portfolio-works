import type { Reading, Sensor } from './types.ts';

/** トピック plant/<ライン>/<設備>/<センサー>・本文 {"ts": "…", "v": …} → 測定値（形の違うものは捨てる） */
export function parse(topic: string, payload: Buffer | string): Reading | null {
  const m = /^plant\/[a-z]+\/(M\d{2})\/(vib|temp|cur)$/.exec(topic);
  if (!m) return null;
  try {
    const { ts, v } = JSON.parse(String(payload)) as { ts: string; v: unknown };
    const t = Date.parse(ts);
    if (!Number.isFinite(t) || typeof v !== 'number') return null;
    return { machine: m[1]!, sensor: m[2] as Sensor, ts: t, value: v };
  } catch {
    return null;
  }
}
