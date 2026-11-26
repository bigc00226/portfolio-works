/*
 * The stages of the video's project (project/ = the finished code) — the three mistakes as first written, then fixed in
 * the order of the video. Used by capture-app.js (to run the real app at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: the 部長 step from "over" 1,000,000 yen (`>`), the applicant's own 課長 step kept (a 課長 can
 *      approve his own request), the step advanced without checking that the request is still as it was read
 *   1  mistake 1 fixed: 100 万円「以上」(`>=`)
 *   2  mistake 2 fixed: no step for the applicant himself (the 課長's own request goes to the 部長) + its unit test
 *   3  mistake 3 fixed: requests.version (002), checked and increased in the same transaction (optimistic lock) → 409
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');

const LIMIT_OK = "  if (input.amount >= MANAGER_LIMIT || input.category === 'contract') one('部長', org.headOf(me));";
const LIMIT_BAD = "  if (input.amount > MANAGER_LIMIT || input.category === 'contract') one('部長', org.headOf(me));";
const SELF_OK = [
  '  // 1. 所属課の課長',
  '  const chief = org.chiefOf(me);',
  "  if (chief.id !== me.id) one('課長', chief); // 自分の申請は自分で承認しない",
  '  // 2. 100 万円以上・契約・課長自身の申請は部長',
  "  if (input.amount >= MANAGER_LIMIT || input.category === 'contract' || chief.id === me.id) one('部長', org.headOf(me));",
].join('\n');
const SELF_BAD = [
  '  // 1. 所属課の課長',
  "  one('課長', org.chiefOf(me));",
  '  // 2. 100 万円以上・契約は部長',
  LIMIT_OK,
].join('\n');
const TEST_SELF = [
  '',
  '',
  "test('課長自身の申請は、自分では承認せず部長へ', () => {",
  "  assert.deepEqual(show(route({ applicantId: 'yamada', category: 'travel', amount: 86_400 })), ['部長:佐藤']);",
  '});',
].join('\n');
const LOCK = [
  '    // 読んだ後にほかの人が先に処理していたら、何もしないで 409（楽観的ロック）',
  "    const v = await tx.query('UPDATE requests SET version = version + 1 WHERE id = $1 AND version = $2', [r.id, r.version]);",
  '    if (v.rowCount === 0) return null;',
];
const TX_HEAD = '  const next = await transaction(async (tx) => {';
const CONFLICT = "  if (next === null) return Response.json({ error: 'ほかの承認者が先に処理しました。画面を更新してください' }, { status: 409 });";
const VERSION = '  version: number;';

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  'lib/route.ts': [[2, SELF_OK, SELF_BAD], [1, LIMIT_OK, LIMIT_BAD]],
  'tests/route.test.ts': [[2, TEST_SELF, '']],
  'app/api/requests/[id]/act/route.ts': [[3, [TX_HEAD, ...LOCK].join('\n'), TX_HEAD], [3, CONFLICT + '\n', '']],
  'lib/requests.ts': [[3, '  step_count: number;\n' + VERSION + '\n', '  step_count: number;\n']],
};
const ADDED = { 'db/migrations/002_request_version.sql': 3 };

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8');

/** the text of a project file at a stage (null: the file does not exist yet) */
function text(p, stage) {
  if (ADDED[p] && stage < ADDED[p]) return null;
  let s = finished(p);
  for (const [fix, ok, bad] of [...(VARIANTS[p] || [])].sort((a, b) => b[0] - a[0])) {
    if (stage >= fix) continue;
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

/** writes the project at `stage` into the working folder (sources only; node_modules / .next / data stay) */
function apply(stage, work) {
  for (const p of files()) {
    const t = text(p, stage);
    const dest = path.join(work, p);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, VARIANTS, ADDED, LIMIT_OK, LIMIT_BAD, SELF_OK, SELF_BAD, TEST_SELF, LOCK, TX_HEAD, CONFLICT, VERSION, text, files, apply, finished };
