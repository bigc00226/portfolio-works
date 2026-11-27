/*
 * The stages of the video's project (project/ = the finished code) — the three mistakes as first written in
 * geofence/src/tracker.rs, then fixed in the order of the video. Used by capture-app.js (to run the real code at each
 * stage) and build-files.js (what VS Code shows and types), so the code on screen is the code that ran.
 *
 *   0  as first written: the point is built as [latitude, longitude] while the fences (GeoJSON) are [longitude,
 *      latitude] → no fence ever contains a ping; a vehicle exits as soon as a ping is outside the polygon (GPS jitter
 *      at the boundary → enter / exit again and again); pings are judged in the order they arrive (a late batch with
 *      older pings → an exit before the enter, a negative dwell time)
 *   1  mistake 1 fixed: [ping.lng, ping.lat]
 *   2  mistake 2 fixed: hysteresis — a vehicle exits only when it is more than EXIT_MARGIN_M (20 m) outside
 *   3  mistake 3 fixed: a batch is sorted by device time; pings older than the last judged one are only stored
 *
 *   node stages.js <stage> <working folder>    writes the project at that stage (sources only)
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8').replace(/\r\n/g, '\n');
const TR = 'geofence/src/tracker.rs';

const SWAP_OK = '        let p: LngLat = [ping.lng, ping.lat]; // GeoJSON と同じ [経度, 緯度]\n';
const SWAP_BAD = '        let p: LngLat = [ping.lat, ping.lng]; // 緯度・経度\n';
const USE_OK = 'use crate::geo::{self, LngLat};\n';
const USE_BAD = 'use crate::geo::LngLat;\n';
const MARGIN = '/// 敷地の外に出たと判定する距離（GPS の揺れより大きく）\npub const EXIT_MARGIN_M: f64 = 20.0;\n\n';
const HYST = [
  '            // 境界の近く（GPS の揺れの範囲）は、まだ中とみなす（ヒステリシス）',
  '            let ring = &self.index.get(id).expect("fence").ring;',
  '            if geo::distance_to_edge_m(ring, p) <= EXIT_MARGIN_M {',
  '                continue;',
  '            }',
].join('\n') + '\n';
const LAST_FIELD = '    /// 判定に使った最後の位置の時刻\n    last_ts: Option<i64>,\n';
const SORT = '        pings.sort_by_key(|p| p.ts); // 端末の時刻の順に\n';
const BATCH_OK = '    pub fn on_batch(&mut self, mut pings: Vec<Ping>) -> Vec<Event> {\n';
const BATCH_BAD = '    pub fn on_batch(&mut self, pings: Vec<Ping>) -> Vec<Event> {\n';
const GUARD = [
  '        // すでに判定した時刻より古い位置（遅れて届いたもの）は記録だけ。判定には使わない',
  '        if dev.last_ts.is_some_and(|t| ping.ts <= t) {',
  '            return vec![];',
  '        }',
  '        dev.last_ts = Some(ping.ts);',
].join('\n') + '\n';

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  [TR]: [[1, SWAP_OK, SWAP_BAD], [2, USE_OK, USE_BAD], [2, MARGIN, ''], [2, HYST, ''], [3, LAST_FIELD, ''], [3, SORT, ''], [3, BATCH_OK, BATCH_BAD], [3, GUARD, '']],
};

/** the text of a project file at a stage (null: the file does not exist yet) */
function text(p, stage) {
  let s = finished(p);
  for (const [fix, ok, bad] of [...(VARIANTS[p] || [])].sort((a, b) => b[0] - a[0])) {
    if (stage >= fix) continue;
    if (!s.includes(ok)) throw new Error(`stages: "${ok.slice(0, 60)}…" not in ${p}`);
    s = s.replace(ok, () => bad);
  }
  return s;
}

/** every file of the project (posix paths) */
function files(dir = PROJECT, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

/** writes the project at `stage` into the working folder (sources only; target / node_modules / data stay) */
function apply(stage, work) {
  for (const p of files()) {
    const t = text(p, stage);
    const dest = path.join(work, p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
}

module.exports = { PROJECT, TR, VARIANTS, SWAP_OK, SWAP_BAD, USE_OK, USE_BAD, MARGIN, HYST, LAST_FIELD, SORT, BATCH_OK, BATCH_BAD, GUARD, text, files, apply, finished };

if (require.main === module) {
  const [stage, work] = process.argv.slice(2);
  apply(Number(stage), path.resolve(work));
  console.log('stage', stage, '→', work);
}
