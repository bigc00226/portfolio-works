/*
 * public/videos/data-gas-automation/js/files.js — what VS Code shows and types in the video, from the real project
 * (project/ + stages.js): the code on screen is the code that ran (capture.js).
 *
 *   node tools/snapshots/data-gas-automation/build-files.js
 *
 * Stage 0 (as first written): importOrders reads the unread mails, the quantity is parseInt(…) || 0, the manifest has
 * America/New_York. The fixes are typed over the lines as first written (the import function whole); tests/summary.test.js
 * is created in the video (typed whole). data/ (git-ignored)
 * appears when npm run seed runs (the head of data/mailbox.json as the seed writes it).
 */
const fs = require('fs');
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
// data/ right after npm run seed (the same generator, in a folder of its own)
const DATA = 'C:/Users/Administrator/Documents/movie-work/data-gas-automation/seed-view/';
require('./project/devtools/make_mailbox').build(DATA);
const head = (f, n) => fs.readFileSync(DATA + f, 'utf8').replace(/\r\n/g, '\n').split('\n').slice(0, n).join('\n') + '\n';
L.buildFiles('data-gas-automation', ST, {
  skip: [/^tests\/summary\.test\.js$/],
  typed: {
    readTest: ['  assert.equal(g.ctx.orderRows_(g.ctx.orderSheet_()).length, n);', '});', ...lines(ST.READ_OK)],
    sumTest: [...lines(ST.finished(ST.STEST)), ''],
    doneLabel: lines(ST.DONE_OK),
    importOk: lines(ST.IMPORT_OK),
    tz: [`  ${ST.TZ_OK},`],
    caseOk: lines(ST.CASE_OK),
    qty: lines(ST.QTY_OK),
    retToQty: [...lines(ST.RET_OK), '}', ...lines(ST.TOQTY_OK)],
    mailbox: head('mailbox.json', 40),
    sheetJson: head('spreadsheet.json', 40),
    propsJson: head('properties.json', 10),
  },
  want: {
    [ST.CONFIG]: ST.text(ST.CONFIG, 1),
    [ST.ORDERS]: [ST.text(ST.ORDERS, 1), ST.text(ST.ORDERS, 5)],
    [ST.MANIFEST]: ST.text(ST.MANIFEST, 3),
    [ST.TESTS]: [ST.text(ST.TESTS, 1), ST.text(ST.TESTS, 4)],
    [ST.STEST]: ST.finished(ST.STEST),
  },
  openDirs: ['src', 'tests'],
});
