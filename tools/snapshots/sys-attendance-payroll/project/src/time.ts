import type { ISODate, LocalDateTime } from './types.ts';

const MS = 60_000;

/** 日時 ↔ 分（日本時間の壁時計のまま数える） */
export const toMin = (t: LocalDateTime): number => Date.parse(`${t}:00Z`) / MS;
export const fromMin = (m: number): LocalDateTime => new Date(m * MS).toISOString().slice(0, 16);
export const dateOf = (t: LocalDateTime): ISODate => t.slice(0, 10);

export const addDays = (d: ISODate, n: number): ISODate =>
  new Date(Date.parse(`${d}T00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export const addMonths = (month: string, n: number): string => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1 + n, 1)).toISOString().slice(0, 7);
};

/** 分 m の暦日 */
const days = new Map<number, ISODate>();
export const dateAt = (m: number): ISODate => {
  const k = Math.floor(m / 1440);
  if (!days.has(k)) days.set(k, fromMin(k * 1440).slice(0, 10));
  return days.get(k)!;
};

/** 週の初め（日曜日） */
const weeks = new Map<ISODate, ISODate>();
export const weekStart = (d: ISODate): ISODate => {
  if (!weeks.has(d)) weeks.set(d, addDays(d, -new Date(`${d}T00:00Z`).getUTCDay()));
  return weeks.get(d)!;
};

/** 分 → h:mm */
export const hm = (min: number): string => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
