/*
 * The stages of the video's project (project/ = the finished code) — the three mistakes as first written, then fixed in
 * the order of the video. Used by capture-app.js (to run the real app at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: the slot loop runs to the end of the shift (`t < shift.end`), the staff screen's clock is
 *      UTC (toISOString), the booking API has no protection against two requests at once (no 002 migration, the
 *      database server without btree_gist, no 23P01 handling)
 *   1  mistake 1 fixed: the whole menu must fit in the shift (`t + minutes <= shift.end`)
 *   2  mistake 2 fixed: the clock in Japan time (Intl.DateTimeFormat, Asia/Tokyo)
 *   3  mistake 3 fixed: the exclusion constraint (002), btree_gist loaded by the database server, 23P01 → 409
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');

const CLOCK_OK = [
  '/** 日本時間の "HH:mm" */',
  "const fmt = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' });",
  'export const clock = (d: Date) => fmt.format(d);',
].join('\n');
const CLOCK_BAD = [
  '/** "HH:mm" */',
  'export const clock = (d: Date) => d.toISOString().slice(11, 16);',
].join('\n');

const TAIL_OK = [
  '    return rows[0].id;',
  '  }).catch((e: { code?: string }) => {',
  '    // 時間が重なる予約は、排他制約（23P01）でデータベースが弾く',
  "    if (e.code === '23P01') return null;",
  '    throw e;',
  '  });',
  '  if (id === null) return Response.json({ error: CONFLICT }, { status: 409 });',
  '  return Response.json({ id }, { status: 201 });',
].join('\n');
const TAIL_BAD = [
  '    return rows[0].id;',
  '  });',
  '  return Response.json({ id }, { status: 201 });',
].join('\n');

const GIST = ' --extensions=btree_gist';

/** file → [the fix number, [finished text, as first written]…] */
const VARIANTS = {
  'lib/availability.ts': [1, [['for (let t = shift.start; t + minutes <= shift.end; t += step) {', 'for (let t = shift.start; t < shift.end; t += step) {']]],
  'lib/time.ts': [2, [[CLOCK_OK, CLOCK_BAD]]],
  'package.json': [3, [[GIST + '"', '"']]],
  'app/api/bookings/route.ts': [3, [[TAIL_OK, TAIL_BAD]]],
};
const ADDED = { 'db/migrations/002_no_double_booking.sql': 3 };

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8');

/** the text of a project file at a stage (null: the file does not exist yet) */
function text(p, stage) {
  if (ADDED[p] && stage < ADDED[p]) return null;
  let s = finished(p);
  const v = VARIANTS[p];
  if (v && stage < v[0]) {
    for (const [ok, bad] of v[1]) {
      if (!s.includes(ok)) throw new Error(`stages: "${ok.slice(0, 40)}…" not in ${p}`);
      s = s.replace(ok, () => bad);
    }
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

module.exports = { PROJECT, VARIANTS, ADDED, GIST, CLOCK_OK, CLOCK_BAD, TAIL_OK, TAIL_BAD, text, files, apply, finished };
