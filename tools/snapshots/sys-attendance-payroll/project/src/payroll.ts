import { hm } from './time.ts';
import type { Staff, Totals } from './types.ts';

/** 割増賃金の率（労基法 37 条）：時間外 1.25 倍・月 60 時間を超えた分 1.5 倍・深夜は 0.25 倍を加算・法定休日 1.35 倍 */
export const RATE = { overtime: 1.25, over60: 1.5, night: 0.25, holiday: 1.35 };
export const OVER60 = 60 * 60;

export type Pay = { overtime: number; night: number; holiday: number };

/** 割増賃金（円）。月の合計（丸めた時間）から計算し、円未満は四捨五入 */
export function premiumPay(staff: Staff, t: Totals): Pay {
  const perMin = staff.hourly / 60;
  const within = Math.min(t.overtime, OVER60);
  const over = Math.max(0, t.overtime - OVER60);
  return {
    overtime: Math.round(perMin * (within * RATE.overtime + over * RATE.over60)),
    night: Math.round(perMin * t.night * RATE.night),
    holiday: Math.round(perMin * t.holiday * RATE.holiday),
  };
}

export const CSV_HEADER = ['対象月', '職員番号', '氏名', '雇用区分', '出勤日数', '労働時間', '時間外（60時間まで）', '時間外（60時間超）', '深夜', '法定休日', '時間外手当', '深夜手当', '休日手当'];

const cell = (v: string | number): string => (/[",\r\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));

/** 給与ソフト取込用 CSV（UTF-8・BOM 付き・CRLF。時間は h:mm、手当は円） */
export function payrollCsv(month: string, rows: { staff: Staff; t: Totals }[]): string {
  const lines = rows.map(({ staff, t }) => {
    const pay = premiumPay(staff, t);
    return [month, staff.id, staff.name, staff.employment, t.days, hm(t.work), hm(Math.min(t.overtime, OVER60)), hm(Math.max(0, t.overtime - OVER60)),
      hm(t.night), hm(t.holiday), pay.overtime, pay.night, pay.holiday];
  });
  return '﻿' + [CSV_HEADER, ...lines].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
