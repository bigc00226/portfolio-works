// samples/nyukin_20261105.txt を作る：全銀協フォーマットの振込入金通知のサンプル（銀行・会社・金額はすべて架空）
import { writeFile } from 'node:fs/promises';
import iconv from 'iconv-lite';

const DAY = '081105';   // 令和 8 年 11 月 5 日（和暦 YYMMDD）
const n = (v: number, len: number) => String(v).padStart(len, '0');
const c = (s: string, len: number) => s.padEnd(len, ' ');   // 半角だけなので 1 文字 = 1 バイト

// 照会番号・金額・振込依頼人名・仕向銀行名・仕向店名
const ROWS: [string, number, string, string, string][] = [
  ['000101', 330000, 'ｶ)ﾃﾞﾓｼﾖｳｶｲ', 'ﾃﾞﾓｼﾝｷﾝ', 'ﾎﾝﾃﾝ'],
  ['000102', 219560, 'ｻﾝﾌﾟﾙｺｳｷﾞﾖｳ(ｶ', 'ﾐﾎﾝｷﾞﾝｺｳ', 'ｴｷﾏｴ'],
  ['000103', 165000, 'ﾕ)ﾃｽﾄｾｲｻｸｼﾖ', 'ｻﾝﾌﾟﾙｷﾞﾝｺｳ', 'ﾎﾝﾃﾝ'],
  ['000104', 143000, 'ｲ)ﾐﾎﾝｶｲ', 'ﾃﾞﾓｼﾝｷﾝ', 'ｷﾀ'],
  ['000105', 77000, 'ｶ)ﾀﾞﾐ-ﾎ-ﾙﾃﾞｨﾝｸﾞｽ', 'ﾐﾎﾝｷﾞﾝｺｳ', 'ﾎﾝﾃﾝ'],
  ['000106', 300000, 'ﾐﾎﾝｹﾝｾﾂ(ｶ', 'ｻﾝﾌﾟﾙｷﾞﾝｺｳ', 'ﾐﾅﾐ'],
  ['000107', 100000, 'ｻﾝﾌﾟﾙｺｳｷﾞﾖｳ(ｶ', 'ﾐﾎﾝｷﾞﾝｺｳ', 'ｴｷﾏｴ'],
  ['000108', 140000, 'ｶ)ﾐﾎﾝｸﾞﾙ-ﾌﾟ', 'ｻﾝﾌﾟﾙｷﾞﾝｺｳ', 'ﾐﾅﾐ'],
];

const records = [
  // ヘッダー：データ区分・種別コード（01）・コード区分（0）・作成日・勘定日（自・至）・銀行・支店・預金種目・口座番号・口座名・ダミー
  '1' + '01' + '0' + DAY + DAY + DAY + '9999' + c('ｻﾝﾌﾟﾙｷﾞﾝｺｳ', 15) + '001' + c('ﾎﾝﾃﾝ', 15) + '1' + '1234567' + c('ｶ)ﾃﾞﾓﾌﾞﾂｻﾝ', 40) + c('', 93),
  // データ：照会番号・勘定日・起算日・金額・うち他店券金額・振込依頼人コード・振込依頼人名・仕向銀行名・仕向店名・取消区分・EDI 情報・ダミー
  ...ROWS.map(([ref, amount, payer, bank, branch]) =>
    '2' + ref + DAY + DAY + n(amount, 10) + n(0, 10) + c('', 10) + c(payer, 48) + c(bank, 15) + c(branch, 15) + '0' + c('', 20) + c('', 52)),
  // トレーラ：入金件数・入金額合計・取消件数・取消金額合計・ダミー
  '8' + n(ROWS.length, 6) + n(ROWS.reduce((s, r) => s + r[1], 0), 12) + n(0, 6) + n(0, 12) + c('', 163),
  // エンド
  '9' + c('', 199),
];
for (const r of records) if (iconv.encode(r, 'Shift_JIS').length !== 200) throw new Error(`200 バイトではありません：${r}`);
await writeFile('samples/nyukin_20261105.txt', iconv.encode(records.join('\r\n') + '\r\n', 'Shift_JIS'));
console.log(`samples/nyukin_20261105.txt：${records.length} レコード`);
