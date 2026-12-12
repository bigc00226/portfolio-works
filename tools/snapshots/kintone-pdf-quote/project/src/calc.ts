/** 見積の計算（入力中の画面と、見積書の PDF で同じ関数を使う） */
export type Rate = '10%' | '8%';
export const RATES: Rate[] = ['10%', '8%'];

/** 数値フィールドの値は文字列：空なら null、数にしてから計算する */
export function toNumber(value: string): number | null {
  if (value === '' || value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** 明細の金額 = 単価 × 数量（どちらかが空なら空） */
export function lineAmount(price: string, qty: string): number | null {
  const p = toNumber(price), q = toNumber(qty);
  return p === null || q === null ? null : Math.round(p * q);
}

export interface Line { amount: number; rate: string }
export interface Totals {
  小計: number;
  消費税: number;
  合計: number;
  税率ごと: Record<Rate, { 対象: number; 消費税: number }>;
}

/** 小計・消費税・合計。消費税は税率ごとに合計してから、1 回だけ 1 円未満を切り捨てる */
export function totals(lines: Line[]): Totals {
  const by: Totals['税率ごと'] = { '10%': { 対象: 0, 消費税: 0 }, '8%': { 対象: 0, 消費税: 0 } };
  for (const l of lines) {
    const r = (RATES as string[]).includes(l.rate) ? (l.rate as Rate) : '10%';
    by[r].対象 += l.amount;
  }
  for (const r of RATES) by[r].消費税 = Math.floor((by[r].対象 * parseInt(r, 10)) / 100);
  const 小計 = by['10%'].対象 + by['8%'].対象;
  const 消費税 = by['10%'].消費税 + by['8%'].消費税;
  return { 小計, 消費税, 合計: 小計 + 消費税, 税率ごと: by };
}
