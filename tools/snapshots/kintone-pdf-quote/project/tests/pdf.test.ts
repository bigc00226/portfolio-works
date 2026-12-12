import { readFileSync } from 'node:fs';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFDict, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { expect, test } from 'vitest';
import { buildQuotePdf, paginate, type Quote, type QuoteLine } from '../src/pdf';

// 画面が jsDelivr から読むのと同じフォント（src/font.ts）
const font = readFileSync('node_modules/@expo-google-fonts/noto-sans-jp/400Regular/NotoSansJP_400Regular.ttf');

const line = (品名: string, 単価: number, 数量: number, 税率 = '10%'): QuoteLine => ({ 品名, 単価, 数量, 税率, 金額: 単価 * 数量 });
const quote = (明細: QuoteLine[]): Quote => ({
  見積番号: 'ANKEN-15',
  見積日: '2026-11-14',
  取引先名: '北町ストア株式会社',
  件名: '本社 3 階 会議室の備品',
  担当者: '佐々木 香織',
  支払条件: '月末締め翌月末払い',
  明細,
  備考: '',
});
// 経理の見本と同じ見積（calc.test.ts）
const SAMPLE = [
  line('事務用チェア', 12800, 7),
  line('デスクマット', 1980, 7),
  line('ミネラルウォーター 2L×6本', 1058, 3, '8%'),
  line('コーヒー豆 1kg', 2980, 2, '8%'),
];

test('見積書の PDF：1 ページ、題は見積番号', async () => {
  const pdf = await buildQuotePdf(quote(SAMPLE), font);
  const doc = await PDFDocument.load(pdf);
  expect(doc.getPageCount()).toBe(1);
  expect(doc.getTitle()).toBe('見積書 ANKEN-15');
  expect(pdf.length).toBeLessThan(100_000); // フォント（5.7 MB）は使った文字だけ
});

/** PDF に埋め込んだフォント（使った文字だけのサブセット）のグリフを全部読んで、読めなかった数 */
async function brokenGlyphs(pdf: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(pdf);
  let broken = 0;
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    const file = obj instanceof PDFDict ? doc.context.lookup(obj.get(PDFName.of('FontFile2'))) : undefined;
    if (!(file instanceof PDFRawStream)) continue;
    const font = fontkit.create(decodePDFRawStream(file).decode());
    for (let i = 0; i < font.numGlyphs; i++) {
      try {
        void font.getGlyph(i).path;
      } catch {
        broken++;
      }
    }
  }
  return broken;
}

test('埋め込んだフォントの文字が全部読める', async () => {
  expect(await brokenGlyphs(await buildQuotePdf(quote(SAMPLE), font))).toBe(0);
});

test('明細が 32 行：2 ページに分けて、合計の欄は最後のページ', async () => {
  expect(paginate(32)).toEqual([[0, 26], [26, 32]]);
  expect(paginate(24)).toEqual([[0, 24], [24, 24]]); // 表は入るが、合計の欄が入らない
  const lines = Array.from({ length: 32 }, (_, i) => line(`品目 ${i + 1}`, 1000, 1));
  const doc = await PDFDocument.load(await buildQuotePdf(quote(lines), font));
  expect(doc.getPageCount()).toBe(2);
});
