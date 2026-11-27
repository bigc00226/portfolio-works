/*
 * The stages of the app-safety-check project (project/ = the finished code): the three mistakes as first written, then
 * found and fixed in the order of the video. Used by capture.js (to build and run the real code at each stage) and
 * build-files.js (what VS Code shows and types), so the code on screen is the code that ran.
 *
 *   0  as first written: the 震度 of the XML ("1"…"4", "5-", "5+", "6-", "6+", "7") compared as strings ("5+" < "5-":
 *      offices with 震度5強 are missed); the tally counts only a department's own members (not its sub-departments)
 *      and every answer (a changed answer counts twice)
 *   1  AlertRuleTest added (it fails: 沼津営業所, 静岡県東部 震度5強, is missing)
 *   2  mistake 1 fixed: the enum Shindo, compared by its order
 *   3  mistake 2 fixed: departments count their sub-departments (+ the test)
 *   4  the test for a changed answer added (it fails: 2 answers for 1 person)
 *   5  mistake 3 fixed: only the latest answer of each person is counted
 *
 *   node stages.js <stage> <working folder>    writes the project at that stage
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8');

/** the text of `file` from the line containing `a` to the end of the line containing `b` (after a) */
function between(file, a, b) {
  const s = finished(file);
  if (s.indexOf(a) < 0) throw new Error(`stages: "${a}" not in ${file}`);
  const i = s.lastIndexOf('\n', s.indexOf(a)) + 1;
  const j = s.indexOf(b, i);
  if (j < 0) throw new Error(`stages: "${b}" not in ${file}`);
  return s.slice(i, s.indexOf('\n', j) + 1);
}
const T = (lines) => lines.join('\n') + '\n';
const S = 'shared/src/commonMain/kotlin/com/example/anpi/';
const ST_ = 'shared/src/commonTest/kotlin/com/example/anpi/';

/* ---- 1 震度：文字列の比較 → enum の順番 */
const SHINDO = S + 'Shindo.kt';
const SHINDO_OK = between(SHINDO, '/**', 'fun shindoLabel(code: String): String = Shindo.of(code).label');
const SHINDO_BAD = T([
  '/** 震度の表示（防災情報 XML の MaxInt は "1"〜"4"・"5-"・"5+"・"6-"・"6+"・"7"） */',
  'fun shindoLabel(code: String): String = when (code) {',
  '    "5-" -> "震度5弱"',
  '    "5+" -> "震度5強"',
  '    "6-" -> "震度6弱"',
  '    "6+" -> "震度6強"',
  '    else -> "震度$code"',
  '}',
]);
const RULE = S + 'AlertRule.kt';
const RULE_CLASS_OK = 'class AlertRule(private val threshold: Shindo = Shindo.FIVE_LOWER) {\n';
const RULE_CLASS_BAD = 'class AlertRule(private val threshold: String = "5-") {\n';
const RULE_CMP_OK = between(RULE, '        if (Shindo.of(area.maxInt) >= threshold)', '        if (Shindo.of(area.maxInt) >= threshold)');
const RULE_CMP_BAD = '        if (area.maxInt >= threshold) Hit(office, area) else null // 震度（MaxInt）が "5-"（5弱）以上\n';

/* ---- 2 集計：下の部署の人も */
const TALLY = S + 'Tally.kt';
const ROLLUP_OK = between(TALLY, '            val ids = org.subtree(d.id)', '            val members = targets.filter { it.departmentId in ids }');
const ROLLUP_BAD = '            val members = targets.filter { it.departmentId == d.id }\n';

/* ---- 3 集計：変更した回答は最新だけ */
const LATEST_LINE_OK = between(TALLY, '        val latest = answers.groupBy', '        val latest = answers.groupBy');
const MINE_OK = between(TALLY, '            val mine = members.mapNotNull', '            val mine = members.mapNotNull');
const MINE_BAD = '            val mine = answers.filter { a -> members.any { it.id == a.employeeId } }\n';

/* ---- the tests */
const TALLY_TEST = ST_ + 'TallyTest.kt';
const TEST_ROLLUP = '\n' + between(TALLY_TEST, '    @Test\n    fun `上の部署には', '        assertEquals(1, row(rows, "chubu").answered)') + '    }\n';
const TEST_LATEST = '\n' + between(TALLY_TEST, '    @Test\n    fun `回答を変えても', '        assertEquals(0, shizuoka.safe)') + '    }\n';

/** file → [[the stage it reaches its finished form, finished text, as first written]…] (a later one is undone first) */
const VARIANTS = {
  [SHINDO]: [[2, SHINDO_OK, SHINDO_BAD]],
  [RULE]: [[2, RULE_CLASS_OK, RULE_CLASS_BAD], [2, RULE_CMP_OK, RULE_CMP_BAD]],
  [TALLY]: [[3, ROLLUP_OK, ROLLUP_BAD], [5, LATEST_LINE_OK, ''], [5, MINE_OK, MINE_BAD]],
  [TALLY_TEST]: [[3, TEST_ROLLUP, ''], [4, TEST_LATEST, '']],
};
const ADDED = { [ST_ + 'AlertRuleTest.kt']: 1 };

/** the text of a project file at a stage (null: the file does not exist yet) */
function text(p, stage) {
  if (ADDED[p] && stage < ADDED[p]) return null;
  let s = finished(p);
  for (const [fix, ok, bad] of [...(VARIANTS[p] || [])].sort((a, b) => b[0] - a[0])) {
    if (stage >= fix) continue;
    if (!s.includes(ok)) throw new Error(`stages: "${ok.slice(0, 60)}…" not in ${p}`);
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

/** writes the project at `stage` into the working folder (files without variants are copied byte for byte) */
function apply(stage, work) {
  for (const p of files()) {
    const dest = path.join(work, p);
    if (!VARIANTS[p] && !ADDED[p]) {
      const b = fs.readFileSync(path.join(PROJECT, p));
      if (!fs.existsSync(dest) || !fs.readFileSync(dest).equals(b)) { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, b); }
      continue;
    }
    const t = text(p, stage);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, VARIANTS, ADDED, SHINDO, SHINDO_OK, SHINDO_BAD, RULE, RULE_CLASS_OK, RULE_CLASS_BAD, RULE_CMP_OK, RULE_CMP_BAD, TALLY, ROLLUP_OK, ROLLUP_BAD, LATEST_LINE_OK, MINE_OK, MINE_BAD, TALLY_TEST, TEST_ROLLUP, TEST_LATEST, text, files, apply, finished };

if (require.main === module) {
  const [stage, work] = process.argv.slice(2);
  apply(Number(stage), path.resolve(work));
  console.log('stage', stage, '→', work);
}
