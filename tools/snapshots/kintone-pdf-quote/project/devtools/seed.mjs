/*
 * 開発用の kintone（kintone-local）のデータを作る：dev-data/apps.json（アプリ・ユーザー）と、レコード（架空）
 *   npm run seed
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { users, customers, deals } from './apps.mjs';

const DIR = 'dev-data';
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(`${DIR}/records`, { recursive: true });
fs.mkdirSync(`${DIR}/files`, { recursive: true });

// 決まった乱数（何度作っても同じデータ）
let s = 20261109;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];

/** レイアウトのフィールドの type は、フィールドの type（kintone のフォームのレイアウトと同じ形） */
function layout(app) {
  const fix = (cells, fields) => cells.map((c) => ({ ...c, type: fields[c.code].type }));
  return app.layout.map((r) => (r.type === 'SUBTABLE' ? { ...r, fields: fix(r.fields, app.fields[r.code].fields) } : { ...r, fields: fix(r.fields, app.fields) }));
}
const apps = [customers, deals].map((a) => ({ ...a, layout: layout(a), revision: 3, createdAt: '2026-09-01T00:00:00Z' }));
fs.writeFileSync(`${DIR}/apps.json`, JSON.stringify({ users, loginUser: 'Administrator', apps, plugins: [] }, null, 1));

const meta = (u, at) => ({ creator: u, modifier: u, created: at, updated: at });
const admin = { code: 'Administrator', name: 'Administrator' };
const v = (type, value) => ({ type, value });

/* ---- 11 取引先マスタ */
const NAMES = ['北町ストア株式会社', '港南ロジ株式会社', '有限会社みどり設計', 'あおば歯科クリニック', '株式会社さくら不動産', '東山工業株式会社',
  '医療法人わかば会', '株式会社ひなた保育', '西浜フーズ株式会社', '株式会社つばめ印刷', '丘の上ホテル株式会社', '株式会社こもれび薬局',
  '南台建設株式会社', '株式会社ほしぞら学習塾', '株式会社みなと設備', '大川運輸株式会社', '株式会社しらかば商事', '社会福祉法人やまびこ会'];
const TERMS = ['月末締め翌月末払い', '20日締め翌月10日払い', '月末締め翌月末払い', '前払い'];
const custs = NAMES.map((name, i) => ({ code: `C-${1001 + i * 7}`, name, terms: TERMS[i % 4] }));
fs.writeFileSync(`${DIR}/records/11.json`, JSON.stringify(custs.map((c, i) => ({
  $id: v('__ID__', String(i + 1)), $revision: v('__REVISION__', '1'), $meta: meta(admin, '2026-09-01T00:00:00Z'),
  取引先コード: v('SINGLE_LINE_TEXT', c.code), 取引先名: v('SINGLE_LINE_TEXT', c.name), 支払条件: v('DROP_DOWN', c.terms),
}))));

/* ---- 12 案件管理（見積明細つき） */
const GOODS = [
  ['事務用チェア', 12800, '10%'], ['デスクマット', 1980, '10%'], ['ホワイトボード W1800', 38500, '10%'], ['収納キャビネット', 24800, '10%'],
  ['LED デスクライト', 6480, '10%'], ['会議テーブル W1800', 46200, '10%'], ['パーティション H1600', 22000, '10%'], ['設置作業', 35000, '10%'],
  ['ミネラルウォーター 2L×6本', 1058, '8%'], ['コーヒー豆 1kg', 2980, '8%'], ['お茶 ティーバッグ 100袋', 1280, '8%'], ['個包装クッキー 50個', 2450, '8%'],
];
const TITLES = ['新店舗の什器一式', '倉庫の照明 LED 化', '事務所レイアウト変更', '受付まわりの備品', '休憩室の入れ替え', '研修室の机と椅子',
  '待合室の備品', '支店の開設準備', '来客用の飲み物（定期）', '書庫の整理と収納', '会議室の入れ替え', '社員食堂の備品', '展示会ブースの備品', '分室の開設'];
const SALES = users.slice(1);
/** 金額・税率ごとの消費税（1 円未満切り捨て）・合計 — 入力済みの見積の値 */
function totals(lines) {
  const base = { '10%': 0, '8%': 0 };
  for (const l of lines) base[l.rate] += l.price * l.qty;
  const tax = Math.floor((base['10%'] * 10) / 100) + Math.floor((base['8%'] * 8) / 100);
  const sub = base['10%'] + base['8%'];
  return { sub, tax, total: sub + tax };
}
const deal = (id, title, cust, lines, o) => {
  const t = totals(lines);
  const at = `2026-10-${String(1 + ((id * 3) % 28)).padStart(2, '0')}T0${1 + (id % 8)}:${String((id * 13) % 60).padStart(2, '0')}:00Z`;
  const user = { code: o.sales.code, name: o.sales.name };
  return {
    $id: v('__ID__', String(id)), $revision: v('__REVISION__', '2'), $meta: meta(user, at),
    案件名: v('SINGLE_LINE_TEXT', title), 取引先コード: v('SINGLE_LINE_TEXT', cust.code), 取引先名: v('SINGLE_LINE_TEXT', cust.name), 支払条件: v('SINGLE_LINE_TEXT', cust.terms),
    担当者: v('USER_SELECT', [user]), 確度: v('DROP_DOWN', o.rank), 受注予定日: v('DATE', o.date),
    見積明細: v('SUBTABLE', lines.map((l, k) => ({ id: String(4000 + id * 10 + k), value: {
      品名: v('SINGLE_LINE_TEXT', l.name), 単価: v('NUMBER', String(l.price)), 数量: v('NUMBER', String(l.qty)), 税率: v('DROP_DOWN', l.rate), 金額: v('NUMBER', String(l.price * l.qty)),
    } }))),
    小計: v('NUMBER', String(t.sub)), 消費税: v('NUMBER', String(t.tax)), 合計: v('NUMBER', String(t.total)), 備考: v('MULTI_LINE_TEXT', o.note || ''), 見積書: v('FILE', o.files || []),
  };
};
const records = [];
const DAYS = ['2026-11-20', '2026-11-27', '2026-11-30', '2026-12-04', '2026-12-11', '2026-12-18', '2026-12-25', '2027-01-15', '2027-01-29'];
for (let i = 0; i < TITLES.length; i++) {
  const n = 2 + Math.floor(rnd() * 3);
  const lines = [];
  for (let k = 0; k < n; k++) { const [name, price, rate] = pick(GOODS); if (!lines.some((l) => l.name === name)) lines.push({ name, price, rate, qty: 1 + Math.floor(rnd() * 12) }); }
  records.push(deal(i + 1, TITLES[i], custs[(i * 5) % custs.length], lines, { sales: SALES[i % 3], rank: pick(['A', 'B', 'B', 'C']), date: pick(DAYS) }));
}
// 経理の見本と同じ見積（税率ごとに 1 回だけ端数を切り捨てる）
records.push(deal(TITLES.length + 1, '本社 3 階 会議室の備品', custs[0], [
  { name: '事務用チェア', price: 12800, qty: 7, rate: '10%' }, { name: 'デスクマット', price: 1980, qty: 7, rate: '10%' },
  { name: 'ミネラルウォーター 2L×6本', price: 1058, qty: 3, rate: '8%' }, { name: 'コーヒー豆 1kg', price: 2980, qty: 2, rate: '8%' },
], { sales: SALES[0], rank: 'A', date: '2026-11-27' }));
// 本社移転のオフィス家具一式（明細が 32 行）
const MOVE = [
  ['フリーアドレスデスク W1600', 68000, 12], ['オフィスチェア（肘付き）', 32800, 24], ['ミーティングテーブル W2400', 98000, 2],
  ['ミーティングチェア', 14800, 16], ['収納キャビネット（3 段）', 24800, 10], ['収納キャビネット（両開き）', 36500, 6],
  ['個人ロッカー（6 人用）', 58000, 4], ['パーティション H1600 W1200', 22000, 8], ['パーティション 連結ポール', 3200, 8],
  ['ホワイトボード W1800', 38500, 3], ['プロジェクタースクリーン 100 型', 46000, 1], ['受付カウンター W1800', 128000, 1],
  ['来客用ソファ（2 人掛け）', 89000, 2], ['ローテーブル', 32000, 1], ['傘立て', 6800, 2], ['コートハンガー', 9800, 4],
  ['マガジンラック', 18500, 1], ['LED デスクライト', 6480, 12], ['シュレッダー（A4・マイクロカット）', 54000, 2],
  ['複合機用キャビネット', 26000, 1], ['ゴミ箱（分別 3 連）', 15800, 4], ['フロアマット 900×1500', 12400, 3],
  ['電源タップ（6 口・2 m）', 2480, 24], ['LAN ケーブル（5 m）', 980, 24], ['ケーブルトレー', 4600, 12], ['掛け時計', 5800, 3],
  ['救急箱（薬品つき）', 12800, 1], ['観葉植物（設置・初月分）', 8800, 4], ['家具の組立・設置', 280000, 1],
  ['旧事務所からの移設作業', 180000, 1], ['廃棄家具の引取り', 96000, 1], ['養生・清掃', 45000, 1],
].map(([name, price, qty]) => ({ name, price, qty, rate: '10%' }));
records.push(deal(TITLES.length + 2, '本社移転（オフィス家具一式）', custs[1], MOVE, { sales: SALES[1], rank: 'A', date: '2026-12-18', note: '搬入は 2027 年 1 月 9 日（土）・10 日（日）の 2 日間を予定しています。\n旧事務所の家具の移設・引取りを含みます。' }));
records[records.length - 2].備考.value = '納品は 12 月第 1 週を予定しています。';

// 前に作った見積書（Excel から PDF にしていたもの）がついている案件
const files = {};
async function oldQuote(rec, date) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([595.28, 841.89]).drawText(`Quote ${rec.$id.value} (${date}) - made in Excel`, { x: 48, y: 780, size: 12, font });
  const buf = Buffer.from(await doc.save({ updateFieldAppearances: false }));
  const key = `${date.replace(/-/g, '')}101500${crypto.createHash('sha256').update(rec.$id.value).digest('hex').toUpperCase()}`.slice(0, 49);
  const name = `見積書_ANKEN-${rec.$id.value}_${date.replace(/-/g, '')}.pdf`;
  fs.writeFileSync(`${DIR}/files/${key}`, buf);
  files[key] = { contentType: 'application/pdf', name, size: String(buf.length) };
  rec.見積書.value = [{ contentType: 'application/pdf', fileKey: key, name, size: String(buf.length) }];
}
await oldQuote(records[12], '2026-10-28');
await oldQuote(records[13], '2026-10-30');
fs.writeFileSync(`${DIR}/files/files.json`, JSON.stringify(files, null, 1));
fs.writeFileSync(`${DIR}/records/12.json`, JSON.stringify(records));

console.log(`dev-data: ${apps.map((a) => `${a.id} ${a.name}`).join(' / ')}`);
console.log(`  取引先マスタ ${custs.length} 件・案件管理 ${records.length} 件・添付の見積書 ${Object.keys(files).length} 件（架空のデータ）`);
