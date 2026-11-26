import type { ISODate } from './types.ts';

/** 今日（日本時間）。テスト・検証のときは APP_TODAY で固定できる */
export function today(): ISODate {
  return process.env.APP_TODAY ?? new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
}
