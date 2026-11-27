/*
 * The stages of the video's project (project/ = the finished code) — the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real project at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: たびサンプル's stay_to (the last night) used as the check-out day → one night short;
 *      みほんトラベル's check-in time converted to UTC before taking the date → the stay starts a day early;
 *      a resent webhook: "already processed?" is checked first and the event recorded only after the booking was
 *      committed (two commits) → deliveries of the same event at the same moment both book (no unique constraints)
 *   1  mistake 1 fixed: check_out = stay_to + 1 day
 *   2  mistake 2 fixed: the date taken in the hotel's time zone (Asia/Tokyo)
 *   3  mistake 3 fixed: the event id claimed first (INSERT … ON CONFLICT DO NOTHING) in the same transaction as the
 *      booking, unique constraints on (site, event_id) and (site, external_id)
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const SKIP_IN_FILES = ['app/static/htmx.min.js'];

const IMPORT_TZ_OK = 'from datetime import date, datetime, timedelta\n\nfrom .config import HOTEL_TZ\n';
const IMPORT_TZ_BAD = 'from datetime import date, datetime, timedelta, timezone\n';
const IMPORT_DELTA_BAD = 'from datetime import date, datetime, timezone\n';
const LOCAL_OK = [
  `    """'2026-12-24T00:00:00+09:00' → 宿の日付（宿の時刻に直してから日付にする）"""`,
  '    return datetime.fromisoformat(value).astimezone(HOTEL_TZ).date()',
].join('\n');
const LOCAL_BAD = [
  `    """'2026-12-24T00:00:00+09:00' → 日付（保存は UTC にそろえる）"""`,
  '    return datetime.fromisoformat(value).astimezone(timezone.utc).date()',
].join('\n');
const LAST_OK = '        check_out=date.fromisoformat(p["stay_to"]) + timedelta(days=1),';
const LAST_BAD = '        check_out=date.fromisoformat(p["stay_to"]),';

const CLAIM_OK = [
  '    # 同じイベント（再送）は 1 回だけ処理する',
  '    claimed = db.scalar(',
  '        insert(WebhookEvent).values(site=site, event_id=event_id).on_conflict_do_nothing().returning(WebhookEvent.id)',
  '    )',
  '    if claimed is None:',
].join('\n');
const CLAIM_BAD = [
  '    # 同じイベント（再送）は 1 回だけ処理する',
  '    if db.scalars(select(WebhookEvent).where(WebhookEvent.site == site, WebhookEvent.event_id == event_id)).first():',
].join('\n');
const RECORD_OK = '        return 409, {"error": "sold out", "detail": str(e)}\n    return (201';
const RECORD_BAD = [
  '        return 409, {"error": "sold out", "detail": str(e)}',
  '    db.add(WebhookEvent(site=site, event_id=event_id))  # 処理済みとして記録',
  '    db.commit()',
  '    return (201',
].join('\n');
const IMPORT_INSERT = 'from sqlalchemy.dialects.postgresql import insert\n';
const UNIQUE_BOOKING = '    __table_args__ = (UniqueConstraint("site", "external_id"),)\n';
const UNIQUE_EVENT = '    __table_args__ = (UniqueConstraint("site", "event_id"),)\n';

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  'app/channels.py': [
    [1, LAST_OK, LAST_BAD],
    [1, IMPORT_TZ_BAD, IMPORT_DELTA_BAD],
    [2, IMPORT_TZ_OK, IMPORT_TZ_BAD],
    [2, LOCAL_OK, LOCAL_BAD],
  ],
  'app/webhooks.py': [[3, CLAIM_OK, CLAIM_BAD], [3, RECORD_OK, RECORD_BAD], [3, IMPORT_INSERT, '']],
  'app/models.py': [[3, UNIQUE_BOOKING, ''], [3, UNIQUE_EVENT, '']],
};

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8').replace(/\r\n/g, '\n');

/** the text of a project file at a stage */
function text(p, stage) {
  let s = finished(p);
  // a later fix is undone first; within one fix, the listed order is kept reversed (so a variant's text can build on the next)
  const vs = (VARIANTS[p] || []).map((v, i) => [...v, i]).sort((a, b) => b[0] - a[0] || b[3] - a[3]);
  for (const [fix, ok, bad] of vs) {
    if (stage >= fix) continue;
    if (!s.includes(ok)) throw new Error(`stages: "${ok.slice(0, 60)}…" not in ${p} (stage ${stage})`);
    s = s.replace(ok, () => bad);
  }
  return s;
}

/** every source file of the project (posix paths) */
function files(dir = PROJECT, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '__pycache__') continue;
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

/** writes the project at `stage` into the working folder (sources only; .venv / node_modules / data stay) */
function apply(stage, work) {
  for (const p of files()) {
    const t = p.endsWith('.min.js') ? null : text(p, stage);
    const dest = path.join(work, p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (t == null) { if (!fs.existsSync(dest)) fs.copyFileSync(path.join(PROJECT, p), dest); continue; }
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
  for (const d of ['app', 'tests', 'scripts']) fs.rmSync(path.join(work, d, '__pycache__'), { recursive: true, force: true });
}

module.exports = { PROJECT, SKIP_IN_FILES, VARIANTS, LAST_OK, LAST_BAD, LOCAL_OK, LOCAL_BAD, CLAIM_OK, CLAIM_BAD, RECORD_OK, RECORD_BAD, IMPORT_INSERT, UNIQUE_BOOKING, UNIQUE_EVENT, IMPORT_TZ_OK, IMPORT_TZ_BAD, IMPORT_DELTA_BAD, text, files, apply, finished };
