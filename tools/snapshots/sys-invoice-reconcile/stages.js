/*
 * The stages of the video's project (project/ = the finished code): the three mistakes as first written, then fixed in
 * the order of the video. Used by capture-app.js (the real runs at each stage) and build-files.js (what VS Code shows /
 * types), so the code on screen is the code that ran.
 *
 *   0  as first written: the fixed-length fields cut one byte late (1-based positions used as 0-based), the half-width
 *      kana converted with a table (a dakuten stays a separate character), no transfer fee in the reconciliation
 *   1  mistake 1 fixed: `f.pos - 1`
 *   2  the dakuten case added to the kana test (it fails)
 *   3  mistake 2 fixed: NFKC (ﾀﾞ → ダ)
 *   4  mistake 3 fixed: typical transfer fees deducted by the payer (FEES) + its test
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');

const KANA_OK = [
  '/** 半角カナ → 全角カナ（NFKC：濁点・半濁点も前の文字と合わせて 1 文字に） */',
  "const toFullKana = (s: string) => s.normalize('NFKC');",
].join('\n');
const KANA_BAD = [
  '/** 半角カナ → 全角カナ */',
  "const HALF = 'ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝﾞﾟ';",
  "const FULL = 'ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン゛゜';",
  "const toFullKana = (s: string) => [...s].map((c) => (HALF.includes(c) ? FULL[HALF.indexOf(c)] : c)).join('');",
].join('\n');

const FEES = '\n/** よくある振込手数料（先方が差し引いて振り込むことがある額） */\nexport const FEES = [110, 165, 220, 330, 440, 550, 660, 770, 880];\n';
const FEE_BLOCK = [
  '',
  '  // 先方が振込手数料を差し引いて振り込んだもの',
  '  const fees = open.flatMap((i) => FEES.filter((f) => i.open - f === amount).map((f) => ({ i, f })));',
  "  if (fees.length === 1) return { status: 'matched', options: [{ lines: full([fees[0].i]), fee: fees[0].f, excess: 0 }], note: `振込手数料 ${fees[0].f} 円を差し引いて入金` };",
  '',
].join('\n');
const FEE_TEST = [
  '',
  '',
  "test('先方が振込手数料を差し引いた入金は、手数料を付けて消込', () => {",
  "  const p = plan(219560, [inv('A', 220000), inv('B', 99000, '2026-11-30')]);",
  "  assert.equal(p.status, 'matched');",
  '  assert.equal(p.options[0].fee, 440);',
  '});',
].join('\n');
const DAKU_TEST = [
  '',
  '',
  "test('濁点・半濁点は前の文字と合わせて 1 文字に', () => {",
  "  assert.equal(normalizePayer('ｶ)ﾃﾞﾓｼﾖｳｶｲ'), 'デモシヨウカイ');",
  "  assert.equal(normalizePayer('ｻﾝﾌﾟﾙｺｳｷﾞﾖｳ(ｶ'), 'サンプルコウギヨウ');",
  '});',
].join('\n');
const SLICE_OK = 'rec.subarray(f.pos - 1, f.pos - 1 + f.len)';
const SLICE_BAD = 'rec.subarray(f.pos, f.pos + f.len)';

/** [file, stage it is fixed at, finished text, as first written] */
const CHANGES = [
  ['src/zengin.ts', 1, SLICE_OK, SLICE_BAD],
  ['tests/kana.test.ts', 2, DAKU_TEST, ''],
  ['src/kana.ts', 3, KANA_OK, KANA_BAD],
  ['src/reconcile.ts', 4, FEES, ''],
  ['src/reconcile.ts', 4, FEE_BLOCK, ''],
  ['tests/reconcile.test.ts', 4, FEE_TEST, ''],
];

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8');

/** the text of a project file at a stage */
function text(p, stage) {
  let s = finished(p);
  for (const [file, at, ok, bad] of CHANGES) {
    if (file !== p || stage >= at) continue;
    if (!s.includes(ok)) throw new Error(`stages: "${ok.slice(0, 40)}…" not in ${p}`);
    s = s.replace(ok, () => bad);
  }
  return s;
}

function files(dir = PROJECT, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

/** writes the project at `stage` into the working folder (sources only; the sample file is binary: copied as is) */
function apply(stage, work) {
  for (const p of files()) {
    const dest = path.join(work, p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (/\.txt$/.test(p)) { fs.copyFileSync(path.join(PROJECT, p), dest); continue; }
    const t = text(p, stage);
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, CHANGES, KANA_OK, KANA_BAD, FEES, FEE_BLOCK, FEE_TEST, DAKU_TEST, SLICE_OK, SLICE_BAD, text, files, apply, finished };
