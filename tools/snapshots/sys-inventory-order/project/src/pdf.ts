import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import subsetFont from 'subset-font';
import { TAX_PERCENT, type PurchaseOrder } from './purchase-order.ts';

const FONT = new URL('../assets/fonts/BIZUDPGothic-Regular.ttf', import.meta.url);
const FONT_BOLD = new URL('../assets/fonts/BIZUDPGothic-Bold.ttf', import.meta.url);

/** 発注元（自社） */
export const COMPANY = {
  name: 'サンプル食材卸株式会社',
  dept: '本社倉庫 購買課',
  address: '〒000-0000 東京都〇〇区〇〇 1-2-3',
  tel: 'TEL 03-0000-0000　FAX 03-0000-0001',
};

/** A4 縦（pt・y は上から） */
export const LAYOUT = {
  width: 595.28, height: 841.89, left: 48, right: 547,
  sum: { top: 202, width: 250, height: 34 },
  info: { top: 258, gap: 16 },
  table: { top: 316, head: 20, row: 22 },
};
const COLS = [
  { title: 'No', x: 48, w: 24, align: 'center' },
  { title: '商品コード', x: 72, w: 62, align: 'left' },
  { title: '品名', x: 134, w: 190, align: 'left' },
  { title: '入数', x: 324, w: 52, align: 'right' },
  { title: '数量', x: 376, w: 50, align: 'right' },
  { title: '単価（税抜）', x: 426, w: 60, align: 'right' },
  { title: '金額（税抜）', x: 486, w: 61, align: 'right' },
] as const;

/**
 * フォントは使う文字だけに絞ってから埋め込む（pdf-lib の subset: true は日本語の字形が欠けるので harfbuzz で）。
 * 残す文字：このファイルの文字列と、発注書のデータに出てくる文字。
 */
async function embed(pdf: PDFDocument, file: URL, chars: string): Promise<PDFFont> {
  return pdf.embedFont(await subsetFont(await readFile(file), chars, { targetFormat: 'truetype' }));
}

const yen = (n: number) => '¥' + n.toLocaleString('ja-JP');
const WEEK = '日月火水木金土';
const jaDate = (d: string, week = false) => {
  const [y, m, dd] = d.split('-').map(Number);
  const w = WEEK[new Date(Date.UTC(y!, m! - 1, dd!)).getUTCDay()];
  return `${y}年${m}月${dd}日${week ? `（${w}）` : ''}`;
};

/** 発注書の PDF（金額は税抜・消費税は軽減税率 8%） */
export async function purchaseOrderPdf(po: PurchaseOrder): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const chars = JSON.stringify(po) + (await readFile(new URL(import.meta.url), 'utf8'));
  const font = await embed(pdf, FONT, chars);
  const bold = await embed(pdf, FONT_BOLD, chars);
  pdf.setTitle(`発注書 ${po.poNo}`);
  pdf.setAuthor(COMPANY.name);

  const { width, height, left: L, right: R } = LAYOUT;
  const page = pdf.addPage([width, height]);
  const ink = rgb(0.12, 0.12, 0.12), gray = rgb(0.4, 0.4, 0.4), rule = rgb(0.75, 0.75, 0.75);
  const Y = (top: number) => height - top;
  const text = (s: string, x: number, top: number, size = 9.5, f: PDFFont = font, color = ink) =>
    page.drawText(s, { x, y: Y(top), size, font: f, color });
  const right = (s: string, x: number, top: number, size = 9.5, f: PDFFont = font, color = ink) =>
    text(s, x - f.widthOfTextAtSize(s, size), top, size, f, color);
  const hline = (top: number, x1 = L, x2 = R, t = 0.6, color = rule) =>
    page.drawLine({ start: { x: x1, y: Y(top) }, end: { x: x2, y: Y(top) }, thickness: t, color });

  // 見出し
  text('発 注 書', L, 62, 22, bold);
  right(`発注番号　${po.poNo}`, R, 48, 9);
  right(`発注日　${jaDate(po.orderDate)}`, R, 62, 9);
  hline(76, L, R, 1.2, ink);

  // 宛先・発注元
  text(`${po.supplier.name}　御中`, L, 112, 13, bold);
  hline(120, L, L + 262, 0.8, ink);
  text(`仕入先コード　${po.supplier.id}`, L, 136, 8.5, font, gray);
  right(COMPANY.name, R, 104, 10.5, bold);
  right(COMPANY.dept, R, 119, 9);
  right(COMPANY.address, R, 133, 8.5, font, gray);
  right(COMPANY.tel, R, 146, 8.5, font, gray);

  text('下記のとおり発注いたします。納品予定日までにご手配をお願いいたします。', L, 184, 9.5);

  // 発注金額
  const s = LAYOUT.sum;
  page.drawRectangle({ x: L, y: Y(s.top + s.height), width: s.width, height: s.height, borderWidth: 1.2, borderColor: ink });
  text('発注金額（税込）', L + 10, s.top + 22, 9.5);
  right(yen(po.total), L + s.width - 10, s.top + 24, 16, bold);

  // 納品
  const info: [string, string][] = [['納品予定日', jaDate(po.arrivalDate, true)], ['納品場所', '本社倉庫（冷蔵・冷凍・常温）'], ['お支払い', '月末締め・翌月末払い']];
  info.forEach(([k, v], i) => {
    const top = LAYOUT.info.top + i * LAYOUT.info.gap;
    text(k, L, top, 9, font, gray);
    text(v, L + 64, top, 9.5, i === 0 ? bold : font);
  });

  // 明細
  const t = LAYOUT.table;
  page.drawRectangle({ x: L, y: Y(t.top + t.head), width: R - L, height: t.head, color: rgb(0.94, 0.94, 0.94) });
  const cell = (s2: string, c: (typeof COLS)[number], top: number, f: PDFFont = font, size = 8.8) => {
    if (c.align === 'right') right(s2, c.x + c.w - 6, top, size, f);
    else if (c.align === 'center') text(s2, c.x + (c.w - f.widthOfTextAtSize(s2, size)) / 2, top, size, f);
    else text(s2, c.x + 6, top, size, f);
  };
  COLS.forEach((c) => cell(c.title, c, t.top + 14, font, 8.4));
  hline(t.top, L, R, 0.8, ink);
  hline(t.top + t.head);
  po.lines.forEach((l, i) => {
    const top = t.top + t.head + i * t.row;
    const row = [String(l.lineNo), l.sku, l.name, `${l.caseQty}${l.unit}`, `${l.cases} ケース`, yen(l.caseCost), yen(l.amount)];
    row.forEach((v, k) => cell(v, COLS[k]!, top + 15));
    hline(top + t.row);
  });
  const bottom = t.top + t.head + po.lines.length * t.row;
  hline(bottom, L, R, 0.8, ink);

  // 合計
  const totals: [string, string][] = [['小計', yen(po.subtotal)], [`消費税（${TAX_PERCENT}%・軽減税率対象）`, yen(po.tax)], ['合計', yen(po.total)]];
  totals.forEach(([k, v], i) => {
    const top = bottom + 22 + i * 18;
    const last = i === totals.length - 1;
    text(k, R - 220, top, last ? 10 : 9, last ? bold : font);
    right(v, R - 6, top, last ? 10.5 : 9, last ? bold : font);
    hline(top + 6, R - 220, R, last ? 1 : 0.5, last ? ink : rule);
  });

  // 備考
  const note = bottom + 22 + totals.length * 18 + 26;
  text('備考', L, note, 9, bold);
  [
    '・冷蔵品は 10℃以下、冷凍品は −18℃以下で納品してください。',
    '・賞味期限は、納品日に賞味期間の 2/3 以上残っているものをお願いします。',
    '・この発注書は在庫・発注管理システムから出力しています。ご不明点は購買課まで。',
  ].forEach((s2, i) => text(s2, L, note + 18 + i * 15, 8.6, font, gray));

  return pdf.save();
}
