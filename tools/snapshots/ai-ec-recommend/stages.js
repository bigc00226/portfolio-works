/*
 * The stages of the video's project (project/ = the finished code) — the three mistakes as first written, then fixed in
 * the order of the video, and the hybrid (embeddings) added. Used by capture-app.js (to run the real project at each
 * stage) and build-files.js (what VS Code shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: the evaluation splits the sessions at random (scripts/eval.mjs), the item similarity is the
 *      raw count of sessions together (src/cf.mjs), no embeddings in the model, every similar item shown
 *   1  mistake 1 fixed: the evaluation trains on the log before 2026-10-27 and tests on the last two weeks
 *   2  mistake 2 fixed: popular items discounted (cosine similarity)
 *   3  the hybrid: product texts embedded (multilingual-e5-small), used for new items / to fill the rows
 *   4  mistake 3 fixed: out-of-stock items and tools the member already bought are not shown (+ its unit test)
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');

const SPLIT_OK = "// 最後の 2 週間を評価用に（それより前のログだけで学習する）\nconst { train, test } = timeSplit(shop.sessions, '2026-10-27');";
const SPLIT_BAD = '// 評価用に 15% をランダムに取り分ける\nconst { train, test } = randomSplit(shop.sessions);';
const COS_OK = '      // 人気の商品ほど割り引く（コサイン類似度）\n      list.push({ id: b, score: n / Math.sqrt(count.get(a) * count.get(b)) });';
const COS_BAD = '      list.push({ id: b, score: n });';
const EVAL_IMPORTS = "import { readFile } from 'node:fs/promises';\nimport { contentSim } from '../src/content.mjs';\nimport { hybrid } from '../src/hybrid.mjs';\n";
const EVAL_MODEL = "models['ハイブリッド（＋埋め込み）'] = hybrid(cf, contentSim(JSON.parse(await readFile('cache/item-vectors.json', 'utf8'))));\n";
const MODEL_IMPORTS = "import { readFile } from 'node:fs/promises';\nimport { contentSim } from './content.mjs';\nimport { hybrid } from './hybrid.mjs';\n";
const MODEL_OK = "  // 履歴の少ない新商品は、商品説明の近さ（埋め込み）で補う\n  const content = contentSim(JSON.parse(await readFile('cache/item-vectors.json', 'utf8')));\n  return { viewed: hybrid(viewed, content), bought: hybrid(bought, content) };";
const MODEL_BAD = '  return { viewed, bought };';
const FILTER = '    // 在庫切れと、もう買った道具（消耗品はまた買うので残す）は出さない\n    .filter((p) => p.stock > 0 && !(bought.has(p.id) && !p.consumable))\n';
const TEST_FILTER_HEAD = "\n\ntest('在庫切れと、もう買った道具は出さない（消耗品は出す）', () => {";

/** file → [[the stage it appears in, finished text, as first written]…] (a later stage is undone first) */
const VARIANTS = {
  'scripts/eval.mjs': [[3, EVAL_IMPORTS, ''], [3, EVAL_MODEL, ''], [1, SPLIT_OK, SPLIT_BAD]],
  'src/cf.mjs': [[2, COS_OK, COS_BAD]],
  'src/model.mjs': [[3, MODEL_IMPORTS, ''], [3, MODEL_OK, MODEL_BAD]],
  'src/recommend.mjs': [[4, FILTER, '']],
};
const ADDED = { 'src/hybrid.mjs': 3 };
// the unit test of the display rule: added with the fix (stage 4) — the file's last test
const TEST = 'test/recommend.test.mjs';

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8');

/** the text of a project file at a stage (null: the file does not exist yet) */
function text(p, stage) {
  if (ADDED[p] && stage < ADDED[p]) return null;
  let s = finished(p);
  if (p === TEST && stage < 4) {
    const at = s.indexOf(TEST_FILTER_HEAD);
    if (at < 0) throw new Error('stages: the display-rule test not found');
    s = s.slice(0, at) + '\n';
    s = s.replace("import { recommend } from '../src/recommend.mjs';\n", '');
  }
  for (const [stg, ok, bad] of [...(VARIANTS[p] || [])].sort((a, b) => b[0] - a[0])) {
    if (stage >= stg) continue;
    if (!s.includes(ok)) throw new Error(`stages: "${ok.slice(0, 50)}…" not in ${p}`);
    s = s.replace(ok, () => bad);
  }
  return s;
}

/** every source file of the project (posix paths) */
function files(dir = PROJECT, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

/** writes the project at `stage` into the working folder (sources only; data / cache / public/models・vendor stay) */
function apply(stage, work) {
  for (const p of files()) {
    const t = text(p, stage);
    const dest = path.join(work, p);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, VARIANTS, ADDED, TEST, SPLIT_OK, SPLIT_BAD, COS_OK, COS_BAD, EVAL_IMPORTS, EVAL_MODEL, MODEL_IMPORTS, MODEL_OK, MODEL_BAD, FILTER, TEST_FILTER_HEAD, text, files, apply, finished };
