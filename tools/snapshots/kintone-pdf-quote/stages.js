/*
 * The stages of the kintone-pdf-quote project (project/ = the finished code: the anken-customize project of the
 * kintone-customize video, with the quote PDF added) — the mistakes as first written, then fixed in the order of the video.
 * Used by capture.js (runs the real project at each stage) and build-files.js.
 *
 *   0  as first written: the font is embedded with subset: true through @pdf-lib/fontkit as it is (its subset writes the
 *      short loca format under 64 KB — after a glyph of odd length every glyph is misplaced: Chrome shows the PDF with
 *      characters missing; the tests only checked the pages); the record update sets 見積書 to the new file only (a FILE
 *      field is replaced as a whole: the quote made earlier is gone); one page only (32 lines run off the page)
 *   1  tests/pdf.test.ts: every glyph of the embedded font must decode — fails
 *   2  src/pdf.ts: the long loca format
 *   3  src/files.ts: keepFiles (download and upload again: a record's fileKey is for downloads only); desktop.ts uses it
 *   4  src/pdf.ts: paginate (the table head on each page, the totals on the last); tests/pdf.test.ts: 32 lines → 2 pages
 */
const path = require('path');
const L = require('../_data/lib');

const PDF = 'src/pdf.ts', TESTS = 'tests/pdf.test.ts', FILES = 'src/files.ts', DESKTOP = 'src/desktop.ts';
const P = path.join(__dirname, 'project');
const fin = (p) => require('fs').readFileSync(path.join(P, p), 'utf8').replace(/\r\n/g, '\n');
/** the text from the line starting with `a` to the end of the line starting with `b` (whole lines) */
function block(p, a, b) {
  const s = fin(p);
  const i = s.indexOf(a);
  const k = s.indexOf(b, i);
  const j = k < 0 ? -1 : s.indexOf('\n', k + b.length - 1) + 1;
  if (i < 0 || j <= 0) throw new Error(`block not found in ${p}: ${a}`);
  return s.slice(i, j);
}

// 1, 2 — the long loca format
const LOCA = block(PDF, '/*\n * @pdf-lib/fontkit 1.1.1', '};\n\n/** 見積書の PDF') .replace(/\/\*\* 見積書の PDF[^\n]*\n$/, '');
const REG_OK = '  pdf.registerFontkit(fontkitLongLoca);\n';
const REG_BAD = '  pdf.registerFontkit(fontkit);\n';
const T_IMPORT_OK = "import fontkit from '@pdf-lib/fontkit';\nimport { PDFDocument, PDFDict, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';\n";
const T_IMPORT_BAD = "import { PDFDocument } from 'pdf-lib';\n";
const GLYPHS = '\n' + block(TESTS, '/** PDF に埋め込んだフォント', "test('埋め込んだフォントの文字が全部読める'").replace(/test\('埋め込んだ[^\n]*\n$/, '') +
  "test('埋め込んだフォントの文字が全部読める', async () => {\n  expect(await brokenGlyphs(await buildQuotePdf(quote(SAMPLE), font))).toBe(0);\n});\n";

// 3 — keep the files attached before
const KEEP = '\n' + block(FILES, '/**\n * 添付済みのファイルを残す', '  );\n}');
const D_IMPORT_OK = "import { keepFiles, upload } from './files';\n";
const D_IMPORT_BAD = "import { upload } from './files';\n";
const PUT_OK = '      record: { 見積書: { value: [...(await keepFiles(record.見積書.value, name)), { fileKey }] } },\n';
const PUT_BAD = '      record: { 見積書: { value: [{ fileKey }] } },\n';

// 4 — pages
const PAGINATE = block(PDF, '// 1 ページに入る明細の行数', '    from = to;\n  }\n}') + '\n';
const LOOP_OK = block(PDF, '  const pages = paginate(q.明細.length);', '  });');
const LOOP_BAD = `  const d = drawer(pdf.addPage(A4), font);
  let y = tableHead(d, header(d, q, t.合計));
  q.明細.forEach((l, k) => (y = row(d, y, k + 1, l)));
  footer(d, y, q, t);
`;
const T_PG_OK = "import { buildQuotePdf, paginate, type Quote, type QuoteLine } from '../src/pdf';\n";
const T_PG_BAD = "import { buildQuotePdf, type Quote, type QuoteLine } from '../src/pdf';\n";
const PAGES_TEST = '\n' + block(TESTS, "test('明細が 32 行", '  expect(doc.getPageCount()).toBe(2);') + '});\n';

const VARIANTS = {
  [PDF]: [[2, LOCA, ''], [2, REG_OK, REG_BAD], [4, PAGINATE, ''], [4, LOOP_OK, LOOP_BAD]],
  [TESTS]: [[1, T_IMPORT_OK, T_IMPORT_BAD], [1, GLYPHS, ''], [4, T_PG_OK, T_PG_BAD], [4, PAGES_TEST, '']],
  [FILES]: [[3, KEEP, '']],
  [DESKTOP]: [[3, D_IMPORT_OK, D_IMPORT_BAD], [3, PUT_OK, PUT_BAD]],
};

module.exports = {
  ...L.stages(P, VARIANTS),
  PDF, TESTS, FILES, DESKTOP, LOCA, REG_OK, T_IMPORT_OK, GLYPHS, KEEP, D_IMPORT_OK, PUT_OK, PAGINATE, LOOP_OK, T_PG_OK, PAGES_TEST,
};
