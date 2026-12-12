/*
 * public/videos/kintone-api-sync/js/files.js — what VS Code shows and types in the video, from the real project
 * (project/ + stages.js): the code on screen is the code that ran (capture.js).
 *
 *   node tools/snapshots/kintone-api-sync/build-files.js
 *
 * Stage 0 (as first written). The fixes are typed over the lines as first written. dev-data/ and data/ appear when
 * `npm run seed` writes them (dev-data/apps.json as the seed writes it; the CSV and the records are not opened).
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
const WORK = 'C:/Users/Administrator/Documents/movie-work/kintone-api-sync/torihiki-sync';

L.buildFiles('kintone-api-sync', ST, {
  typed: {
    appsJson: fs.readFileSync(path.join(WORK, 'dev-data/apps.json'), 'utf8').replace(/\r\n/g, '\n'),
    fetch: lines(ST.FETCH_OK),
    amount: lines(ST.AMOUNT_OK + ST.TO_RECORD_OK),
    loopHead: ['const problems: string[] = [];', ...lines(ST.LOOP_HEAD_OK)],
    problemsOut: lines(ST.PROBLEMS_OUT),
    tAmount: [...lines(ST.T_AMOUNT), ''],
    owned: ['', ...ST.OWNED_OK.trim().split('\n')],
    tantoGone: ['    取引区分: { value: row.取引区分 },'],
    diff: [...lines(ST.DIFF_OK), ''],
    branch: lines(ST.BRANCH_OK),
    tDiff: [...lines(ST.T_DIFF), ''],
  },
  want: {
    [ST.SYNC]: [ST.text(ST.SYNC, 1), ST.text(ST.SYNC, 2), ST.text(ST.SYNC, 3)],
    [ST.RECORD]: [ST.text(ST.RECORD, 2), ST.text(ST.RECORD, 3)],
    [ST.TESTS]: [ST.text(ST.TESTS, 2), ST.text(ST.TESTS, 3)],
  },
  openDirs: ['src', 'tests'],
});
