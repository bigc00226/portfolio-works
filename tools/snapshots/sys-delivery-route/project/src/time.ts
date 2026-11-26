import type { ISODate, Min } from './types.ts';

/** '16:30' → 990 */
export const toMin = (hhmm: string): Min => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** 990 → '16:30'（分未満は四捨五入） */
export const hm = (m: Min): string => {
  const r = Math.round(m);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
};

export const addDays = (d: ISODate, n: number): ISODate => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

/** 今日（日本時間）。テスト・検証のときは APP_TODAY で固定できる */
export function today(): ISODate {
  return process.env.APP_TODAY ?? new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
}
