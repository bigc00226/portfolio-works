/*
 * The stages of the data-gas-automation project (project/ = the finished code) — the mistakes as first written, then fixed
 * in the order of the video. Used by capture.js (runs the real project at each stage) and build-files.js.
 *
 *   0  as first written: importOrders reads the 受注 label's *unread* mails and marks them read (a mail someone opened in
 *      Gmail is never imported); the quantity is parseInt(…) || 0 (full-width digits become 0); appsscript.json has
 *      clasp's default time zone America/New_York (yesterday is computed in New York; the 7 o'clock trigger is New York's)
 *   1  importOrders: the 受注 label minus a 取込済み label, the mail ID against the sheet, the label after the sheet is written;
 *      a test that read mails are imported
 *   2  tests/summary.test.js: the 7 o'clock summary is about yesterday in Japan (fails: 11/08)
 *   3  appsscript.json: Asia/Tokyo
 *   4  the test of the quantity gets full-width digits and units (fails)
 *   5  toQty_: NFKC, the unit dropped, digits only (a quantity it cannot read leaves the order out → the audit lists it)
 */
const path = require('path');
const L = require('../_data/lib');

const MANIFEST = 'src/appsscript.json', CONFIG = 'src/config.js', ORDERS = 'src/orders.js', SUMMARY = 'src/summary.js';
const TESTS = 'tests/orders.test.js', TRIGGERS = 'src/triggers.js', STEST = 'tests/summary.test.js';

const TZ_OK = '"timeZone": "Asia/Tokyo"', TZ_BAD = '"timeZone": "America/New_York"';
const DONE_OK = "  doneLabel: '取込済み', // 受注一覧に入れたメールに付ける\n";

const IMPORT_OK = `/** 受注ラベルのメールのうち、まだ取り込んでいないものを受注一覧に足す（同じメールは 2 回入れない） */
function importOrders() {
  const sheet = orderSheet_();
  const done = GmailApp.getUserLabelByName(CONFIG.doneLabel) || GmailApp.createLabel(CONFIG.doneLabel);
  const seen = new Set(orderRows_(sheet).map((r) => r[HEADER.length - 1]));
  const threads = GmailApp.search(\`label:\${CONFIG.label} -label:\${CONFIG.doneLabel}\`);
  const rows = [];
  for (const thread of threads) {
    for (const msg of thread.getMessages()) {
      const o = parseOrder(msg.getPlainBody());
      if (!o || seen.has(msg.getId())) continue;
      rows.push([msg.getDate(), o.no, o.company, o.person, o.code, o.item, o.qty, o.due, msg.getId()]);
    }
  }
  if (rows.length) sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADER.length).setValues(rows);
  threads.forEach((t) => t.addLabel(done)); // シートに書けてからラベルを付ける
`;
const IMPORT_BAD = `/** 受注ラベルの未読のメールを受注一覧に足し、既読にする */
function importOrders() {
  const sheet = orderSheet_();
  const threads = GmailApp.search(\`label:\${CONFIG.label} is:unread\`);
  const rows = [];
  for (const thread of threads) {
    for (const msg of thread.getMessages()) {
      const o = parseOrder(msg.getPlainBody());
      if (!o) continue;
      rows.push([msg.getDate(), o.no, o.company, o.person, o.code, o.item, o.qty, o.due, msg.getId()]);
      msg.markRead();
    }
  }
  if (rows.length) sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADER.length).setValues(rows);
`;

const QTY_OK = "    qty: toQty_(get('数量')),\n", QTY_BAD = "    qty: parseInt(get('数量'), 10) || 0,\n";
const RET_OK = '  return order.no && order.code && order.qty > 0 ? order : null;\n', RET_BAD = '  return order.no && order.code ? order : null;\n';
const TOQTY_OK = `
/** 数量：全角の数字や、単位（個・点・枚・本・箱）が付いていても数にする（数でなければ NaN） */
function toQty_(text) {
  const t = text.normalize('NFKC').replace(/\\s/g, '').replace(/(個|点|枚|本|箱)$/, '');
  return /^\\d+$/.test(t) ? Number(t) : NaN;
}
`;
const CASE_OK = `
test('数量：全角の数字や単位が付いていても読める', () => {
  const { ctx } = fixture();
  for (const [text, n] of [['12', 12], ['１２', 12], ['12個', 12], ['１０ 箱', 10]]) {
    assert.equal(ctx.parseOrder(body(text))?.qty, n, \`数量：\${text}\`);
  }
});
`;

const READ_OK = `
test('既読のメールも取り込む（営業の人が Gmail で先に開いても漏れない）', () => {
  const g = fixture();
  g.store.mailbox.messages.forEach((m) => { m.unread = false; });
  g.call('importOrders');
  assert.equal(g.ctx.orderRows_(g.ctx.orderSheet_()).length, g.store.mailbox.messages.length);
});
`;

const VARIANTS = {
  [MANIFEST]: [[3, TZ_OK, TZ_BAD]],
  [CONFIG]: [[1, DONE_OK, '']],
  [ORDERS]: [[1, IMPORT_OK, IMPORT_BAD], [5, QTY_OK, QTY_BAD], [5, RET_OK, RET_BAD], [5, TOQTY_OK, '']],
  [TESTS]: [[1, READ_OK, ''], [4, CASE_OK, '']],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS, { absent: [[STEST, 1]] }),
  MANIFEST, CONFIG, ORDERS, SUMMARY, TESTS, TRIGGERS, TZ_OK, DONE_OK, IMPORT_OK, IMPORT_BAD, QTY_OK, RET_OK, TOQTY_OK, CASE_OK, READ_OK, STEST,
};
