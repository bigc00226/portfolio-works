/*
 * 消込済みの入金 → 仕訳（1 入金 = 1 伝票）と、会計ソフトに取り込む CSV
 *   普通預金 / 売掛金、差し引かれた振込手数料は支払手数料、過入金は前受金（金額はすべて円・整数）
 */
export type Settled = { no: number; date: string; ref: string; amount: number; fee: number; excess: number; customer: string; lines: { invoiceId: string; amount: number }[] };
type Side = [account: string, sub: string, amount: number];
export type Row = { no: number; date: string; dr?: Side; cr?: Side; memo: string };

const BANK: [string, string] = ['普通預金', 'サンプル銀行 本店'];

export function toJournal(s: Settled): Row[] {
  const date = s.date.replaceAll('-', '/');
  const ar = s.lines.reduce((t, l) => t + l.amount, 0);
  const rows: Row[] = [{ no: s.no, date, dr: [...BANK, s.amount], cr: ['売掛金', s.customer, ar], memo: `振込入金 ${s.ref} ${s.lines.map((l) => l.invoiceId).join(' ')}` }];
  if (s.fee) rows.push({ no: s.no, date, dr: ['支払手数料', '', s.fee], memo: '振込手数料（差し引かれた分）' });
  if (s.excess) rows.push({ no: s.no, date, cr: ['前受金', s.customer, s.excess], memo: '過入金' });
  return rows;
}

const HEAD = '伝票番号,日付,借方勘定科目,借方補助科目,借方金額,貸方勘定科目,貸方補助科目,貸方金額,摘要';
const cell = (v: string | number) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));

export const toCsv = (rows: Row[]) =>
  [HEAD, ...rows.map((r) => [r.no, r.date, ...(r.dr ?? ['', '', '']), ...(r.cr ?? ['', '', '']), r.memo].map(cell).join(','))].join('\r\n') + '\r\n';
