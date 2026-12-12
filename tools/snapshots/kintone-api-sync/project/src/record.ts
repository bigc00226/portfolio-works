import type { Row } from './csv';

/** kintone のレコードの値（送る形・取得した形） */
export type Fields = Record<string, { value: unknown }>;

/** 同期する項目：基幹が正の項目だけ。担当営業・メモは kintone で営業が変えるので入れない */
export const OWNED = ['取引先コード', '取引先名', '住所', '与信限度額', '支払条件', '取引区分', '基幹更新日'];

/** 金額 → 数値フィールドの値。全角・桁区切りのカンマ・「円」は直し、読めなければ null */
export function toAmount(s: string): string | null {
  const t = s.normalize('NFKC').replace(/[,\s円]/g, '');
  if (t === '') return '';
  return /^\d+$/.test(t) ? String(Number(t)) : null;
}

/** CSV の 1 行 → 取引先マスタのレコード（読めない値は送らずに errors へ） */
export function toRecord(row: Row): { record: Fields; errors: string[] } {
  const errors: string[] = [];
  const record: Fields = {
    取引先コード: { value: row.取引先コード },
    取引先名: { value: row.取引先名 },
    住所: { value: row.住所 },
    支払条件: { value: row.支払条件 },
    取引区分: { value: row.取引区分 },
    基幹更新日: { value: row.更新日.replaceAll('/', '-') },
  };
  const amount = toAmount(row.与信限度額);
  if (amount === null) errors.push(`与信限度額「${row.与信限度額}」`);
  else record.与信限度額 = { value: amount };
  return { record, errors };
}

/** kintone の今の値と比べて、変わった項目だけ（変わっていなければ空） */
export function diff(current: Fields, record: Fields): Fields {
  const out: Fields = {};
  for (const [code, f] of Object.entries(record)) if (current[code]?.value !== f.value) out[code] = f;
  return out;
}
