/*
 * public/videos/kintone-pdf-quote/js/files.js — what VS Code shows and types in the video, from the real project
 * (project/ + stages.js): the code on screen is the code that ran (capture.js).
 *
 *   node tools/snapshots/kintone-pdf-quote/build-files.js
 *
 * Stage 0 (as first written). The fixes are typed over the lines as first written. dev-data/apps.json is the head of
 * the file the seed wrote (the working folder, after capture.js).
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
const WORK = 'C:/Users/Administrator/Documents/movie-work/kintone-pdf-quote/anken-customize';
const head = (f, n) => fs.readFileSync(path.join(WORK, f), 'utf8').replace(/\r\n/g, '\n').split('\n').slice(0, n).join('\n') + '\n';

L.buildFiles('kintone-pdf-quote', ST, {
  extraFiles: { 'dev-data/apps.json': head('dev-data/apps.json', 60) },
  typed: {
    tImport: lines(ST.T_IMPORT_OK),
    glyphs: lines(ST.GLYPHS),
    loca: lines(ST.LOCA),
    reg: lines(ST.REG_OK),
    keep: lines(ST.KEEP),
    dImport: lines(ST.D_IMPORT_OK),
    put: lines(ST.PUT_OK),
    paginate: lines(ST.PAGINATE),
    loop: lines(ST.LOOP_OK),
    tPg: lines(ST.T_PG_OK),
    pagesTest: lines(ST.PAGES_TEST),
  },
  want: {
    [ST.TESTS]: [ST.text(ST.TESTS, 1), ST.text(ST.TESTS, 4)],
    [ST.PDF]: [ST.text(ST.PDF, 2), ST.text(ST.PDF, 4)],
    [ST.FILES]: [ST.text(ST.FILES, 3)],
    [ST.DESKTOP]: [ST.text(ST.DESKTOP, 3)],
  },
  openDirs: ['src', 'tests'],
  closedDirs: [],
});
