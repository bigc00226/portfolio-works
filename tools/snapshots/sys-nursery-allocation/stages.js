/*
 * The stages of the video's project (project/ = the finished Nuxt app) — the mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real app at each stage) and build-files.js (what VS Code shows
 * and types), so the code on screen is the code that ran.
 *
 *   0  as first written: the tie chain done as one sort per rule (the last sort — 受付番号 — wins), the class age taken
 *      on the application date, siblings who asked to enter together placed one by one
 *   1  mistake 1 fixed: one sort, the rules compared in order until one differs
 *   2  mistake 2 fixed: the age on 1 April of the year of entry (2027-04-01)
 *   3  the siblings' tests added (they fail: the allocation still places them one by one)
 *   4  mistake 3 fixed: a household that asked to enter together is placed as a group — all in one nursery, or none
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');

const RANK_OK = [
  '  return [...apps].sort((a, b) => {',
  '    for (const [, cmp] of TIE_CHAIN) {',
  '      const d = cmp(a, b);',
  '      if (d !== 0) return d;',
  '    }',
  '    return 0;',
  '  });',
].join('\n');
const RANK_BAD = [
  '  let list = [...apps];',
  '  for (const [, cmp] of TIE_CHAIN) list = list.sort(cmp); // 上から順に並べ替える',
  '  return list;',
].join('\n');
const AGE_OK = '    classAge: ageOn(c.birth, `${FISCAL_YEAR}-04-01`), // 入所する年度の 4 月 1 日の年齢でクラスを決める';
const AGE_BAD = '    classAge: ageOn(c.birth, c.appliedOn), // 年齢でクラスを決める';
const ALLOC_OK = [
  '  for (const app of ranked) {',
  '    if (decided.has(app.id)) continue;',
  '    // 同時入所の希望：同じ世帯で希望している子をまとめて決める',
  '    const group = app.together ? ranked.filter((a) => a.together && a.householdId === app.householdId) : [app];',
  '    const fits = (n: string) => {',
  '      const need: Seats = {};',
  '      for (const c of group) need[seatKey(n, c.classAge)] = (need[seatKey(n, c.classAge)] ?? 0) + 1;',
  '      return Object.entries(need).every(([k, count]) => (left[k] ?? 0) >= count);',
  '    };',
  '    const pick = app.prefs.findIndex(fits);',
  '    for (const c of group) {',
  '      if (pick >= 0) left[seatKey(app.prefs[pick], c.classAge)]--;',
  '      decided.set(c.id, { id: c.id, nurseryId: pick >= 0 ? app.prefs[pick] : null, prefRank: pick >= 0 ? pick + 1 : null });',
  '    }',
  '  }',
].join('\n');
const ALLOC_BAD = [
  '  for (const app of ranked) {',
  '    const pick = app.prefs.findIndex((n) => (left[seatKey(n, app.classAge)] ?? 0) > 0);',
  '    if (pick >= 0) left[seatKey(app.prefs[pick], app.classAge)]--;',
  '    decided.set(app.id, { id: app.id, nurseryId: pick >= 0 ? app.prefs[pick] : null, prefRank: pick >= 0 ? pick + 1 : null });',
  '  }',
].join('\n');
const SIB_TESTS = [
  '',
  '',
  "  it('きょうだい同時入所：2 人とも入れる園（第 2 希望）にそろって内定', () => {",
  "    const a = app(1, { householdId: 'H9', together: true, classAge: 0 });",
  "    const b = app(2, { householdId: 'H9', together: true, classAge: 2 });",
  "    expect(where(allocate([a, b], { 'N1:0': 1, 'N2:0': 1, 'N2:2': 1 }))).toEqual(['N2', 'N2']);",
  '  });',
  '',
  "  it('きょうだい同時入所：そろって入れる園がなければ 2 人とも保留', () => {",
  "    const a = app(1, { householdId: 'H9', together: true, classAge: 0 });",
  "    const b = app(2, { householdId: 'H9', together: true, classAge: 2 });",
  "    expect(where(allocate([a, b], { 'N1:0': 1, 'N2:0': 1 }))).toEqual([null, null]);",
  '  });',
].join('\n');
const SIB_AFTER = "    expect(where(allocate([app(1), app(2)], { 'N1:1': 1 }))).toEqual(['N1', null]);\n  });";

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  'shared/rank.ts': [[1, RANK_OK, RANK_BAD]],
  'shared/applicant.ts': [[2, AGE_OK, AGE_BAD]],
  'tests/allocate.test.ts': [[3, SIB_AFTER + SIB_TESTS, SIB_AFTER]],
  'shared/allocate.ts': [[4, ALLOC_OK, ALLOC_BAD]],
};
const ADDED = {};
const SKIP = /(^|\/)(node_modules|\.nuxt|\.output|data)(\/|$)/;

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8').replace(/\r\n/g, '\n');

/** the text of a project file at a stage (null: the file does not exist yet) */
function text(p, stage) {
  if (ADDED[p] && stage < ADDED[p]) return null;
  let s = finished(p);
  for (const [fix, ok, bad] of [...(VARIANTS[p] || [])].sort((a, b) => b[0] - a[0])) {
    if (stage >= fix) continue;
    const at = s.indexOf(ok);
    if (at < 0) throw new Error(`stages: "${ok.slice(0, 50)}…" not in ${p}`);
    s = s.slice(0, at) + bad + s.slice(at + ok.length);
  }
  return s;
}

/** every source file of the project (posix paths) */
function files(dir = PROJECT, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (SKIP.test(rel)) continue;
    if (e.isDirectory()) out.push(...files(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

/** writes the project at `stage` into the working folder (node_modules, .nuxt, data stay) */
function apply(stage, work) {
  for (const p of files()) {
    const t = text(p, stage);
    const dest = path.join(work, p);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, VARIANTS, RANK_OK, RANK_BAD, AGE_OK, AGE_BAD, ALLOC_OK, ALLOC_BAD, SIB_TESTS, text, files, apply, finished };

if (require.main === module) {
  for (const s of [0, 1, 2, 3, 4]) for (const p of Object.keys(VARIANTS)) text(p, s);
  const [cmd, stage, work] = process.argv.slice(2);
  if (cmd === 'apply') { apply(+stage, work); console.log('applied stage', stage, '→', work); } else console.log('stages ok');
}
