/*
 * The stages of the video's project (project/ = the finished code) — the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real app at each stage) and build-files.js (what VS Code shows
 * and types), so the code on screen is the code that ran.
 *
 *   0  as first written: the position check ignores the GPS accuracy; a check-in reads "already stamped?" and then
 *      inserts (two taps at once → two stamps), the app's button stays enabled while it sends; the draw reads the
 *      prize's count and then adds one (people drawing at once → more winners than the cap)
 *   1  mistake 1 fixed: the accuracy circle has to fit in the spot's radius; too inaccurate → "use the QR code"
 *   2  mistake 2 fixed: UNIQUE (user_id, spot_id) (002_stamp_once.sql) + INSERT … ON CONFLICT DO NOTHING; the button is
 *      disabled while it sends
 *   3  mistake 3 fixed: one conditional UPDATE (won < cap) decides and counts the winner
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');

const GEO_OK = [
  '  const d = distance(spot, pos);',
  "  if (pos.accuracy > spot.radius) return 'low-accuracy';",
  "  return d + pos.accuracy <= spot.radius ? 'ok' : 'too-far';",
].join('\n');
const GEO_BAD = ['  const d = distance(spot, pos);', "  return d <= spot.radius ? 'ok' : 'too-far';"].join('\n');

const INSERT_OK = [
  '  const ins = await db.query(',
  '    `INSERT INTO stamps (user_id, spot_id, method, lat, lng, accuracy, stamped_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
  '     ON CONFLICT (user_id, spot_id) DO NOTHING RETURNING id`,',
  '    [userId, spot.id, method, b.lat ?? null, b.lng ?? null, b.accuracy ?? null, now],',
  '  );',
  "  if (!ins.rowCount) return c.json({ status: 'already', spot: spot.name });",
].join('\n');
const INSERT_BAD = [
  "  const dup = await db.query('SELECT 1 FROM stamps WHERE user_id = $1 AND spot_id = $2', [userId, spot.id]);",
  "  if (dup.rowCount) return c.json({ status: 'already', spot: spot.name });",
  '  await db.query(',
  '    `INSERT INTO stamps (user_id, spot_id, method, lat, lng, accuracy, stamped_at) VALUES ($1, $2, $3, $4, $5, $6, $7)`,',
  '    [userId, spot.id, method, b.lat ?? null, b.lng ?? null, b.accuracy ?? null, now],',
  '  );',
].join('\n');
const BUTTON_OK = '<button class="btn green" type="button" :disabled="busy" @click="byGps(open)">';
const BUTTON_BAD = '<button class="btn green" type="button" @click="byGps(open)">';

const DRAW_OK = [
  '  // 当選数を 1 つ増やす：上限に届いていないときだけ（1 本の UPDATE で確かめて増やす）',
  "  const won = await db.query('UPDATE prizes SET won = won + 1 WHERE id = $1 AND won < cap RETURNING name', [PRIZE]);",
  "  if (!won.rowCount) return { status: 'lose', soldOut: true };",
  "  await db.query('UPDATE entries SET prize_id = $1 WHERE user_id = $2', [PRIZE, userId]);",
  "  return { status: 'win', prize: won.rows[0].name };",
].join('\n');
const DRAW_BAD = [
  '  // 当選数の上限を確かめてから、1 つ増やす',
  "  const { rows: [p] } = await db.query('SELECT name, won, cap FROM prizes WHERE id = $1', [PRIZE]);",
  "  if (p.won >= p.cap) return { status: 'lose', soldOut: true };",
  "  await db.query('UPDATE prizes SET won = won + 1 WHERE id = $1', [PRIZE]);",
  "  await db.query('UPDATE entries SET prize_id = $1 WHERE user_id = $2', [PRIZE, userId]);",
  "  return { status: 'win', prize: p.name };",
].join('\n');

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  'server/geo.ts': [[1, GEO_OK, GEO_BAD]],
  'server/app.ts': [[2, INSERT_OK, INSERT_BAD]],
  'web/App.vue': [[2, BUTTON_OK, BUTTON_BAD]],
  'server/draw.ts': [[3, DRAW_OK, DRAW_BAD]],
};
const ADDED = { 'db/migrations/002_stamp_once.sql': 2 };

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

/** writes the project at `stage` into the working folder (sources only; node_modules / data stay) */
function apply(stage, work) {
  for (const p of files()) {
    const t = text(p, stage);
    const dest = path.join(work, p);
    if (t == null) { fs.rmSync(dest, { force: true }); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, VARIANTS, ADDED, GEO_OK, GEO_BAD, INSERT_OK, INSERT_BAD, BUTTON_OK, BUTTON_BAD, DRAW_OK, DRAW_BAD, text, files, apply, finished };
