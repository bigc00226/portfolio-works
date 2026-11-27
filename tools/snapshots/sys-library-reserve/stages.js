/*
 * The stages of the video's project (project/ = the finished code) — the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (to run the real project at each stage) and build-files.js (what VS Code
 * shows / types), so the code on screen is the code that ran.
 *
 *   0  as first written: the queue's head is taken with .first() and no order (→ by id, the 受付番号: migrated
 *      reservations come out of order); the hold deadline counts calendar days (start + 7 days); returns run without a
 *      transaction or a row lock (two returns at the same moment read the same head of the queue)
 *   1  mistake 1 fixed: .order_by("reserved_at", "id") — the queue in 予約日時 order
 *   2  mistake 2 fixed: opening.add_open_days — the deadline counts the pickup branch's open days (ClosedDay)
 *   3  mistake 3 fixed: @transaction.atomic + select_for_update() (the copy and the queue's head locked until COMMIT)
 *
 * library/migrations/0001_initial.py is not written by apply(): the video makes it with `makemigrations` (capture.js
 * deletes it first, then copies the generated file back into project/).
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const GENERATED = ['library/migrations/0001_initial.py'];

const Q0 = '    res = Reservation.objects.filter(biblio_id=copy.biblio_id, status=R.WAITING).first()';
const Q1 = [
  '    res = (',
  '        Reservation.objects.filter(biblio_id=copy.biblio_id, status=R.WAITING)',
  '        .order_by("reserved_at", "id")  # 予約日時の順（受付番号の順ではない）',
  '        .first()',
  '    )',
].join('\n');
const Q3 = [
  '    res = (',
  '        Reservation.objects.select_for_update()',
  '        .filter(biblio_id=copy.biblio_id, status=R.WAITING)',
  '        .order_by("reserved_at", "id")  # 予約日時の順（受付番号の順ではない）',
  '        .first()',
  '    )',
].join('\n');
const HOLD_OK = '    return add_open_days(branch, start, HOLD_DAYS)';
const HOLD_BAD = '    return start + timedelta(days=HOLD_DAYS)';
const IMPORT_OPEN_OK = 'from .opening import add_open_days, next_open_day';
const IMPORT_OPEN_BAD = 'from .opening import next_open_day';
const IMPORT_TX = 'from django.db import transaction\n';
const ATOMIC = ['return_copy', 'arrive', 'check_out', 'expire_holds'].map((f) => [`@transaction.atomic\ndef ${f}(`, `def ${f}(`]);
const LOCK_COPY_OK = '    copy = Copy.objects.select_for_update().get(barcode=barcode)\n    if copy.status != S.LOANED:';
const LOCK_COPY_BAD = '    copy = Copy.objects.get(barcode=barcode)\n    if copy.status != S.LOANED:';
const ADD_OPEN_DAYS = [
  '',
  '',
  'def add_open_days(branch: Branch, start: date, days: int) -> date:',
  '    """start の翌日から数えて、開館日で days 日目（休館日は数えない）"""',
  '    closed = closed_days(branch, start, start + timedelta(days=days * 2 + 31))',
  '    day, n = start, 0',
  '    while n < days:',
  '        day += timedelta(days=1)',
  '        if day not in closed:',
  '            n += 1',
  '    return day',
  '',
].join('\n');

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  'library/services.py': [
    [1, Q1, Q0],
    [2, HOLD_OK, HOLD_BAD],
    [2, IMPORT_OPEN_OK, IMPORT_OPEN_BAD],
    [3, Q3, Q1],
    [3, IMPORT_TX, ''],
    [3, LOCK_COPY_OK, LOCK_COPY_BAD],
    ...ATOMIC.map(([ok, bad]) => [3, ok, bad]),
  ],
  'library/opening.py': [[2, ADD_OPEN_DAYS, '']],
};

const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8').replace(/\r\n/g, '\n');

/** the text of a project file at a stage */
function text(p, stage) {
  let s = finished(p);
  for (const [fix, ok, bad] of [...(VARIANTS[p] || [])].sort((a, b) => b[0] - a[0])) {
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
    if (GENERATED.includes(p)) continue;
    const t = text(p, stage);
    const dest = path.join(work, p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== t) fs.writeFileSync(dest, t);
  }
  // compiled bytecode from an earlier stage never survives a rewrite within the same second
  for (const d of ['config', 'library', 'library/tests', 'library/management/commands', 'scripts']) {
    fs.rmSync(path.join(work, d, '__pycache__'), { recursive: true, force: true });
  }
}

module.exports = { PROJECT, GENERATED, VARIANTS, Q0, Q1, Q3, HOLD_OK, HOLD_BAD, IMPORT_OPEN_OK, IMPORT_OPEN_BAD, IMPORT_TX, ATOMIC, LOCK_COPY_OK, LOCK_COPY_BAD, ADD_OPEN_DAYS, text, files, apply, finished };
