/*
 * The stages of the video's project (project/ = the finished code) — the three mistakes as first written, then fixed in
 * the order of the video. Used by capture-app.js (to run the real code at each stage) and build-files.js (what VS Code
 * shows and types), so the code on screen is the code that ran.
 *
 *   0  as first written: Hold() reads the remaining count, then writes it back (no transaction) and picks free seats
 *      with a SELECT, then an UPDATE → oversell and the same seat for two buyers under concurrent requests;
 *      ConfirmPayment() marks the hold paid without checking that it was still "held" → a resent notification issues
 *      the tickets again; ReleaseExpired() selects the expired holds, then expires them one by one by id → a hold
 *      paid in between is expired and its seats go back on sale
 *   1  mistake 1 fixed: one transaction, a conditional UPDATE of the counter, seats taken with FOR UPDATE SKIP LOCKED
 *      (+ the regression test hold_race_test.go)
 *   2  mistake 2 fixed: UPDATE … WHERE status = 'held' — only the first notification issues tickets (handled())
 *   3  mistake 3 fixed: one UPDATE … WHERE status = 'held' AND expires_at <= now RETURNING
 *
 *   node stages.js <stage> <working folder>    writes the project at that stage (sources only)
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, 'project');
const finished = (p) => fs.readFileSync(path.join(PROJECT, p), 'utf8').replace(/\r\n/g, '\n');

/** the text of `file` from the line containing `a` to the end of the line containing `b` (after a) */
function between(file, a, b) {
  const s = finished(file);
  const i = s.lastIndexOf('\n', s.indexOf(a)) + 1;
  if (s.indexOf(a) < 0) throw new Error(`stages: "${a}" not in ${file}`);
  const j = s.indexOf(b, i);
  if (j < 0) throw new Error(`stages: "${b}" not in ${file}`);
  return s.slice(i, s.indexOf('\n', j) + 1);
}
const T = (lines) => lines.join('\n') + '\n';

/* ---- 1 Hold(): read then write, no transaction */
const HOLD = 'internal/ticket/hold.go';
const HOLD_OK = between(HOLD, '\ttx, err := s.db.Begin(ctx)', '\treturn h, tx.Commit(ctx)');
const HOLD_BAD = T([
  '\tif err := checkLimit(ctx, s.db, r); err != nil { // 1 人 4 枚まで',
  '\t\treturn nil, err',
  '\t}',
  '\t// 枚数を増やして、仮押さえを作る',
  '\tif _, err := s.db.Exec(ctx, `UPDATE seat_classes SET taken = $2 WHERE id = $1`, c.ID, c.Taken+r.Qty); err != nil {',
  '\t\treturn nil, err',
  '\t}',
  '\th, err := insertHold(ctx, s.db, r, c, s.clock.Now())',
  '\tif err != nil {',
  '\t\treturn nil, err',
  '\t}',
  '\tif c.Kind == Reserved { // 指定席：空いている席を前の列から',
  '\t\tif h.Seats, err = pickSeats(ctx, s.db, h.ID, c.ID, r.Qty); err != nil {',
  '\t\t\treturn nil, err',
  '\t\t}',
  '\t}',
  '\treturn h, nil',
]);
const PICK_OK = between(HOLD, '\t// 空いている席だけをまとめて押さえる', '\treturn seatsOf(ctx, q, holdID)');
const PICK_BAD = T([
  '\trows, err := q.Query(ctx, `SELECT id, row_label || \'-\' || num FROM seats',
  '\t\tWHERE class_id = $1 AND hold_id IS NULL ORDER BY id LIMIT $2`, classID, qty)',
  '\tif err != nil {',
  '\t\treturn nil, err',
  '\t}',
  '\tvar ids []int',
  '\tvar names []string',
  '\tfor rows.Next() {',
  '\t\tvar id int',
  '\t\tvar name string',
  '\t\tif err := rows.Scan(&id, &name); err != nil {',
  '\t\t\treturn nil, err',
  '\t\t}',
  '\t\tids, names = append(ids, id), append(names, name)',
  '\t}',
  '\tif err := rows.Err(); err != nil {',
  '\t\treturn nil, err',
  '\t}',
  '\tif len(ids) < qty {',
  '\t\treturn nil, ErrSoldOut',
  '\t}',
  '\tif _, err := q.Exec(ctx, `UPDATE seats SET hold_id = $1 WHERE id = ANY($2)`, holdID, ids); err != nil {',
  '\t\treturn nil, err',
  '\t}',
  '\treturn names, nil',
]);

/* ---- 2 ConfirmPayment(): no check that the hold is still "held" */
const PAY = 'internal/ticket/payment.go';
const CONFIRM_OK = between(PAY, '\t// 「仮押さえ」から「支払い済み」に変えられたときだけ', '\t\treturn handled(ctx, tx, h.ID, ev.Data.PaymentID)') + '\t}\n';
const CONFIRM_BAD = T([
  '\tif _, err := tx.Exec(ctx, `UPDATE holds SET status = \'paid\', paid_at = $2, payment_id = $3',
  '\t\tWHERE id = $1`, h.ID, s.clock.Now(), ev.Data.PaymentID); err != nil {',
  '\t\treturn "", err',
  '\t}',
]);
const HANDLED_OK = between(PAY, '// handled：もう「仮押さえ」ではない', '\treturn Refund, nil') + '}\n\n';
const CONFIRM_TAIL_OK = '\t\treturn handled(ctx, tx, h.ID, ev.Data.PaymentID)\n\t}\n';

/* ---- 3 ReleaseExpired(): select, then expire by id one by one */
const EXP = 'internal/ticket/expire.go';
const RELEASE_OK = between(EXP, 'func (s *Store) ReleaseExpired(ctx context.Context) (int, error) {', '\treturn len(list), tx.Commit(ctx)');
const RELEASE_BAD = T([
  'func (s *Store) ReleaseExpired(ctx context.Context) (int, error) {',
  '\t// 期限の過ぎた仮押さえを探して、1 件ずつ失効にする',
  '\trows, err := s.db.Query(ctx, `SELECT id, class_id, qty FROM holds',
  '\t\tWHERE status = \'held\' AND expires_at <= $1`, s.clock.Now())',
  '\tif err != nil {',
  '\t\treturn 0, err',
  '\t}',
  '\tlist, err := pgx.CollectRows(rows, pgx.RowToStructByPos[expiredHold])',
  '\tif err != nil {',
  '\t\treturn 0, err',
  '\t}',
  '\tfor _, h := range list {',
  '\t\ttx, err := s.db.Begin(ctx)',
  '\t\tif err != nil {',
  '\t\t\treturn 0, err',
  '\t\t}',
  '\t\tif _, err := tx.Exec(ctx, `UPDATE holds SET status = \'expired\' WHERE id = $1`, h.ID); err != nil {',
  '\t\t\ttx.Rollback(ctx)',
  '\t\t\treturn 0, err',
  '\t\t}',
  '\t\tif err := release(ctx, tx, h); err != nil {',
  '\t\t\ttx.Rollback(ctx)',
  '\t\t\treturn 0, err',
  '\t\t}',
  '\t\tif err := tx.Commit(ctx); err != nil {',
  '\t\t\treturn 0, err',
  '\t\t}',
  '\t}',
  '\treturn len(list), nil',
]);

/** file → [[the fix number, finished text, as first written]…] (a later fix is undone first) */
const VARIANTS = {
  [HOLD]: [[1, HOLD_OK, HOLD_BAD], [1, PICK_OK, PICK_BAD]],
  [PAY]: [[2, CONFIRM_OK, CONFIRM_BAD], [2, HANDLED_OK, '']],
  [EXP]: [[3, RELEASE_OK, RELEASE_BAD]],
};
const ADDED = { 'internal/ticket/hold_race_test.go': 1 };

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

module.exports = { PROJECT, VARIANTS, ADDED, HOLD, PAY, EXP, HOLD_OK, HOLD_BAD, PICK_OK, PICK_BAD, CONFIRM_OK, CONFIRM_BAD, HANDLED_OK, CONFIRM_TAIL_OK, RELEASE_OK, RELEASE_BAD, text, files, apply, finished };

if (require.main === module) {
  const [stage, work] = process.argv.slice(2);
  apply(Number(stage), path.resolve(work));
  console.log('stage', stage, '→', work);
}
