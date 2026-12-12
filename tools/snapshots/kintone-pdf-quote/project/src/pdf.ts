/*
 * 見積書の PDF（pdf-lib）。A4 縦・1 ページ目に宛名と見積金額、明細の表、最後に小計・消費税・合計
 * 金額は kintone のレコードの値をそのまま使い、税率ごとの内訳は画面と同じ totals（calc.ts）で出す
 */
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type Color, type PDFFont, type PDFPage } from 'pdf-lib';
import { totals, type Totals } from './calc';

export interface QuoteLine {
  品名: string;
  単価: number;
  数量: number;
  税率: string;
  金額: number;
}
export interface Quote {
  見積番号: string;
  見積日: string; // YYYY-MM-DD
  取引先名: string;
  件名: string;
  担当者: string;
  支払条件: string;
  明細: QuoteLine[];
  備考: string;
}

const COMPANY = { 名前: 'みほん生活館株式会社', 部署: '法人営業部', 住所: '〒000-0000 みほん市中央 1-2-3', 電話: 'TEL 00-0000-0000' };
const A4: [number, number] = [595.28, 841.89];
const [W, H] = A4;
const M = 48; // 左右の余白
const ROW = 19; // 明細の 1 行の高さ
const BLACK = rgb(0.13, 0.13, 0.13);
const GRAY = rgb(0.45, 0.45, 0.45);
const RULE = rgb(0.75, 0.75, 0.75);
const SHADE = rgb(0.93, 0.93, 0.93);
// 表の列：左端の x と幅
const COLS = { No: [M, 30], 品名: [M + 30, 229.28], 数量: [M + 259.28, 50], 単価: [M + 309.28, 80], 税率: [M + 389.28, 40], 金額: [M + 429.28, 70] } as const;

const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;
const jpDate = (d: string) => d.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1年$2月$3日');

type Align = 'left' | 'right' | 'center';
type Drawer = ReturnType<typeof drawer>;
function drawer(page: PDFPage, font: PDFFont) {
  return {
    text(s: string, x: number, y: number, o: { size?: number; align?: Align; color?: Color } = {}) {
      const size = o.size ?? 9.5;
      const w = font.widthOfTextAtSize(s, size);
      const left = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
      page.drawText(s, { x: left, y, size, font, color: o.color ?? BLACK });
    },
    line(x1: number, y1: number, x2: number, y2: number, width = 0.5, color: Color = RULE) {
      page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: width, color });
    },
    box(x: number, y: number, w: number, h: number, color: Color = SHADE) {
      page.drawRectangle({ x, y, width: w, height: h, color });
    },
    width: (s: string, size = 9.5) => font.widthOfTextAtSize(s, size),
  };
}

/** 幅に入るように 1 文字ずつ折り返す（備考は長いことがある） */
function wrap(d: Drawer, s: string, width: number, size: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const ch of s) {
    if (cur && d.width(cur + ch, size) > width) {
      lines.push(cur);
      cur = ch.trim();
    } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** 1 ページ目の上：題・宛名・見積金額・見積番号と会社。表を始める y を返す */
function header(d: Drawer, q: Quote, total: number): number {
  d.text('御 見 積 書', W / 2, H - 72, { size: 20, align: 'center' });
  d.line(W / 2 - 78, H - 82, W / 2 + 78, H - 82, 1.2, BLACK);
  d.line(W / 2 - 78, H - 85, W / 2 + 78, H - 85, 0.5, BLACK);

  d.text(`${q.取引先名}　御中`, M, H - 122, { size: 14 });
  d.line(M, H - 129, M + 290, H - 129, 0.8, BLACK);
  d.text(`件名　${q.件名}`, M, H - 152, { size: 10 });
  d.text('下記のとおりお見積り申し上げます。', M, H - 174);
  d.box(M, H - 228, 290, 38);
  d.text('お見積金額（税込）', M + 10, H - 213, { size: 10 });
  d.text(`${yen(total)} -`, M + 280, H - 215, { size: 17, align: 'right' });

  const R = W - M;
  d.text(`見積番号　${q.見積番号}`, R, H - 112, { align: 'right' });
  d.text(`見積日　${jpDate(q.見積日)}`, R, H - 126, { align: 'right' });
  d.text('有効期限　お見積日より 30 日', R, H - 140, { align: 'right' });
  d.text(COMPANY.名前, R, H - 168, { size: 11, align: 'right' });
  d.text(COMPANY.部署, R, H - 183, { align: 'right' });
  d.text(COMPANY.住所, R, H - 197, { size: 8.5, align: 'right', color: GRAY });
  d.text(COMPANY.電話, R, H - 210, { size: 8.5, align: 'right', color: GRAY });
  d.text(`担当　${q.担当者}`, R, H - 226, { align: 'right' });
  return H - 250;
}

/** 表の見出しの行。次の行の上の y を返す */
function tableHead(d: Drawer, y: number): number {
  d.box(M, y - ROW, W - 2 * M, ROW);
  const b = y - 13;
  d.text('No.', COLS.No[0] + COLS.No[1] / 2, b, { size: 9, align: 'center' });
  d.text('品名', COLS.品名[0] + 6, b, { size: 9 });
  d.text('数量', COLS.数量[0] + COLS.数量[1] - 6, b, { size: 9, align: 'right' });
  d.text('単価', COLS.単価[0] + COLS.単価[1] - 6, b, { size: 9, align: 'right' });
  d.text('税率', COLS.税率[0] + COLS.税率[1] / 2, b, { size: 9, align: 'center' });
  d.text('金額', COLS.金額[0] + COLS.金額[1] - 6, b, { size: 9, align: 'right' });
  return y - ROW;
}

/** 明細の 1 行（8% は軽減税率の印 ※） */
function row(d: Drawer, y: number, no: number, l: QuoteLine): number {
  const b = y - 13.5;
  d.text(String(no), COLS.No[0] + COLS.No[1] / 2, b, { size: 9, align: 'center', color: GRAY });
  d.text(l.品名, COLS.品名[0] + 6, b);
  d.text(l.数量.toLocaleString('ja-JP'), COLS.数量[0] + COLS.数量[1] - 6, b, { align: 'right' });
  d.text(l.単価.toLocaleString('ja-JP'), COLS.単価[0] + COLS.単価[1] - 6, b, { align: 'right' });
  d.text(l.税率 === '8%' ? '8%※' : l.税率, COLS.税率[0] + COLS.税率[1] / 2, b, { align: 'center' });
  d.text(l.金額.toLocaleString('ja-JP'), COLS.金額[0] + COLS.金額[1] - 6, b, { align: 'right' });
  d.line(M, y - ROW, W - M, y - ROW);
  return y - ROW;
}

/** 表の下：小計・税率ごとの消費税・合計、支払条件と備考 */
function footer(d: Drawer, y: number, q: Quote, t: Totals) {
  const L = W - M - 250, R = W - M;
  let ty = y - 20;
  const sum = (label: string, value: number, size = 9.5) => {
    d.text(label, L, ty, { size });
    d.text(yen(value), R, ty, { size, align: 'right' });
    ty -= 17;
  };
  sum('小計', t.小計);
  for (const r of ['10%', '8%'] as const) {
    if (t.税率ごと[r].対象) sum(`消費税 ${r}${r === '8%' ? '※' : ''}（対象 ${yen(t.税率ごと[r].対象)}）`, t.税率ごと[r].消費税);
  }
  d.line(L, ty + 11, R, ty + 11, 0.8, BLACK);
  ty -= 4;
  sum('合計', t.合計, 11);

  let ny = y - 20;
  const note = (s: string, color: Color = BLACK) => {
    for (const part of wrap(d, s, L - M - 16, 8.5)) {
      d.text(part, M, ny, { size: 8.5, color });
      ny -= 13;
    }
  };
  if (t.税率ごと['8%'].対象) note('※ は軽減税率（8%）の対象です', GRAY);
  note(`支払条件　${q.支払条件}`);
  for (const s of q.備考.split('\n').filter(Boolean).slice(0, 3)) note(s);
}

// 1 ページに入る明細の行数（表の見出しの 1 行を除く）と、合計の欄の高さ（行数）
const BOTTOM = 60; // ページ番号の上
const ROWS_FIRST = Math.floor((H - 250 - BOTTOM) / ROW) - 1;
const ROWS_NEXT = Math.floor((H - M - BOTTOM) / ROW) - 1;
const FOOTER_ROWS = 6;

/** 明細をページに分ける（[from, to] の並び）。合計の欄が入らなければ、合計だけ次のページへ */
export function paginate(n: number): [number, number][] {
  const pages: [number, number][] = [];
  let from = 0;
  for (;;) {
    const room = pages.length === 0 ? ROWS_FIRST : ROWS_NEXT;
    if (n - from + FOOTER_ROWS <= room) return [...pages, [from, n]];
    const to = Math.min(n, from + room);
    pages.push([from, to]);
    from = to;
  }
}

/*
 * @pdf-lib/fontkit 1.1.1 のサブセットは、グリフのデータを詰めて並べ、64 KB 未満なら loca（グリフの位置）を短い形式（位置 ÷ 2）
 * で書く。長さが奇数のグリフがあると、そのあとのグリフの位置がずれて文字が消える → いつも長い形式（位置そのまま）で書かせる
 */
type SubsetInternals = { _addGlyph(gid: number): number; loca: { version?: number } };
const fontkitLongLoca: typeof fontkit = {
  ...fontkit,
  create(data, postscriptName) {
    const font = fontkit.create(data, postscriptName);
    const createSubset = font.createSubset.bind(font);
    font.createSubset = () => {
      const subset = createSubset();
      const s = subset as unknown as SubsetInternals;
      const addGlyph = s._addGlyph.bind(s);
      s._addGlyph = (gid) => {
        s.loca.version = 1; // 決まっていれば、fontkit は形式を選び直さない
        return addGlyph(gid);
      };
      return subset;
    };
    return font;
  },
};

/** 見積書の PDF。日本語のフォント（TrueType）を埋め込む（PDF の標準フォントは日本語の文字を持っていない） */
export async function buildQuotePdf(q: Quote, fontBytes: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkitLongLoca);
  const font = await pdf.embedFont(fontBytes, { subset: true }); // PDF には使った文字だけを入れる
  pdf.setTitle(`見積書 ${q.見積番号}`, { showInWindowTitleBar: true });
  pdf.setAuthor(COMPANY.名前);
  const t = totals(q.明細.map((l) => ({ amount: l.金額, rate: l.税率 })));

  const pages = paginate(q.明細.length);
  pages.forEach(([from, to], i) => {
    const d = drawer(pdf.addPage(A4), font);
    let y = i === 0 ? header(d, q, t.合計) : H - M;
    if (to > from) y = tableHead(d, y);
    q.明細.slice(from, to).forEach((l, k) => (y = row(d, y, from + k + 1, l)));
    if (i === pages.length - 1) footer(d, y, q, t);
    d.text(`${i + 1} / ${pages.length}`, W / 2, 30, { size: 8.5, align: 'center', color: GRAY });
  });
  return pdf.save();
}
