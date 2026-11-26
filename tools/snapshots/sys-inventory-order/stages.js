// The stages of the project (project/) as the video goes through them — shared by capture.js (which writes each stage
// into the work folder and runs it) and by the video (js/project-src.js carries the same data and function).
//
//   stage 0  the code as typed in the video, with its three mistakes
//   stage 1  納品予定日：リードタイムを営業日で数える（addDays → addBusinessDays）
//   stage 2  引当：納品日に最低残存日数を満たさないロット（期限切れを含む）を除く
//   stage 3  発注数をケース単位に（÷ 入数）＋ そのテスト = project/ as it is
// start: stage 0 without the parts the video types (the project as it was when the video begins).

/** a mistake: `good` (in project/) is `bad` before stage `n` */
const BUGS = [
  { n: 1, file: 'src/reorder.ts', good: '  return addBusinessDays(orderDate, leadDays);\n', bad: '  return addDays(orderDate, leadDays);\n' },
  {
    n: 2, file: 'src/allocate.ts',
    good: '  const usable = lots\n    .filter((l) => daysBetween(deliveryDate, l.bestBefore) >= minRemainDays)\n    .sort(',
    bad: '  const usable = lots\n    .sort(',
  },
  { n: 3, file: 'src/reorder.ts', good: '  const cases = Math.max(0, Math.ceil(need / item.caseQty));\n', bad: '  const cases = Math.max(0, Math.ceil(need));\n' },
  {
    n: 3, file: 'test/reorder.test.ts',
    good: "\ntest('ケース単位に切り上げる（入数 10）', () => {\n  const s = suggest(shrimp, [7, 9, 6, 8, 10, 7, 8, 9], 20, 0, 4);\n  assert.equal(s.reorderPoint, 37);\n  assert.equal(s.cases, 6); // 57 袋 → 6 ケース\n});\n",
    bad: '',
  },
];

/** typed in the video: the text from `from` through `through` (stage-0 text), not there before */
const TYPED = [
  { file: 'src/reorder.ts', from: '/** 安全在庫 = ', through: '  return addDays(orderDate, leadDays);\n}\n\n' },
  { file: 'src/allocate.ts', from: '  const usable = lots\n', through: '  return { picks, short: left };\n' },
  { file: 'src/reorder.ts', from: '/** 発注提案：', through: '  return { sku: item.sku, usable, mean, safety, reorderPoint: rop, cases };\n}\n\n' },
];

/** the files (path → text, as in project/) at a stage */
function atStage(files, stage, start) {
  const out = Object.assign({}, files);
  for (const b of BUGS) {
    if (b.n <= stage) continue;
    if (out[b.file].indexOf(b.good) < 0) throw new Error('stage ' + stage + ': ' + b.file + ' has no ' + JSON.stringify(b.good));
    out[b.file] = out[b.file].replace(b.good, b.bad);
  }
  if (start) {
    for (const t of TYPED) {
      const text = out[t.file], a = text.indexOf(t.from), b = text.indexOf(t.through, a);
      if (a < 0 || b < 0) throw new Error('typed part not found in ' + t.file);
      out[t.file] = text.slice(0, a) + text.slice(b + t.through.length);
    }
  }
  return out;
}

/** the text the video types for TYPED[i] (as it is at stage 0) */
function typedText(files, i) {
  const t = TYPED[i], text = atStage(files, 0)[t.file];
  const a = text.indexOf(t.from), b = text.indexOf(t.through, a);
  return text.slice(a, b + t.through.length);
}

if (typeof module !== 'undefined') module.exports = { BUGS, TYPED, atStage, typedText };
