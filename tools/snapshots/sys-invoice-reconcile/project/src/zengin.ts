import iconv from 'iconv-lite';

/*
 * 全銀協フォーマットの「振込入金通知」：1 レコード 200 バイト・Shift_JIS（カナは半角）
 *   1 ヘッダー → 2 データ（入金 1 件ずつ）→ 8 トレーラ（件数・合計）→ 9 エンド
 * 位置は仕様書どおり 1 から数える
 */
type Field = { name: string; pos: number; len: number };

const DATA: Field[] = [
  { name: 'kind', pos: 1, len: 1 },          // データ区分「2」
  { name: 'ref', pos: 2, len: 6 },           // 照会番号
  { name: 'booked', pos: 8, len: 6 },        // 勘定日（和暦 YYMMDD）
  { name: 'value', pos: 14, len: 6 },        // 起算日
  { name: 'amount', pos: 20, len: 10 },      // 金額
  { name: 'otherBank', pos: 30, len: 10 },   // うち他店券金額
  { name: 'payerCode', pos: 40, len: 10 },   // 振込依頼人コード
  { name: 'payer', pos: 50, len: 48 },       // 振込依頼人名
  { name: 'fromBank', pos: 98, len: 15 },    // 仕向銀行名
  { name: 'fromBranch', pos: 113, len: 15 }, // 仕向店名
  { name: 'cancel', pos: 128, len: 1 },      // 取消区分
  { name: 'edi', pos: 129, len: 20 },        // EDI 情報
];

const TRAILER: Field[] = [
  { name: 'count', pos: 2, len: 6 },         // 入金件数
  { name: 'total', pos: 8, len: 12 },        // 入金額合計
];

export type Deposit = { ref: string; bookedOn: string; amount: number; payer: string; fromBank: string; cancelled: boolean };

/** 和暦（令和）の YYMMDD → "2026-11-05" */
export const fromWareki = (s: string) => `${2018 + Number(s.slice(0, 2))}-${s.slice(2, 4)}-${s.slice(4, 6)}`;

/** 振込入金通知のファイル（バイト列）→ 入金の明細とトレーラの合計。改行（CR LF）はあってもなくてもよい */
export function parseNyukin(file: Buffer): { deposits: Deposit[]; total: number } {
  const bytes = Buffer.from(file.filter((b) => b !== 0x0d && b !== 0x0a));
  if (bytes.length % 200 !== 0) throw new Error(`200 バイトの倍数ではありません（${bytes.length} バイト）`);
  const deposits: Deposit[] = [];
  let total = 0;
  for (let at = 0; at < bytes.length; at += 200) {
    const rec = bytes.subarray(at, at + 200);
    const kind = String.fromCharCode(rec[0]);
    if (kind === '2') {
      const f = fields(rec, DATA);
      deposits.push({ ref: f.ref, bookedOn: fromWareki(f.booked), amount: Number(f.amount), payer: f.payer, fromBank: f.fromBank, cancelled: f.cancel === '1' });
    } else if (kind === '8') {
      total = Number(fields(rec, TRAILER).total);
    }
  }
  return { deposits, total };
}

/** レコードから項目を切り出して Shift_JIS で読む（後ろの空白は落とす） */
function fields(rec: Buffer, layout: Field[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of layout) out[f.name] = iconv.decode(rec.subarray(f.pos - 1, f.pos - 1 + f.len), 'Shift_JIS').trimEnd();
  return out;
}
