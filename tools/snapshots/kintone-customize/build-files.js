/*
 * public/videos/kintone-customize/js/files.js — what VS Code shows and types in the video, from the real project
 * (project/ + stages.js): the code on screen is the code that ran (capture.js).
 *
 *   node tools/snapshots/kintone-customize/build-files.js
 *
 * Stage 0 (as first written). The fixes are typed over the lines as first written; src/date.ts and tests/date.test.ts
 * are created in the video (typed whole); src/types/anken.d.ts appears when `npm run typegen` writes it, dev-data/ when
 * `npm run seed` does (the head of dev-data/apps.json as the seed writes it).
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
const WORK = 'C:/Users/Administrator/Documents/movie-work/kintone-customize/anken-customize';
const head = (f, n) => fs.readFileSync(path.join(WORK, f), 'utf8').replace(/\r\n/g, '\n').split('\n').slice(0, n).join('\n') + '\n';
const custOk = lines(ST.CUSTOMER_OK);

L.buildFiles('kintone-customize', ST, {
  skip: [/^src\/types\/anken\.d\.ts$/, /^src\/date\.ts$/, /^tests\/date\.test\.ts$/],
  typed: {
    types: ST.finished('src/types/anken.d.ts'),
    appsJson: head('dev-data/apps.json', 60),
    sample: ['    expect(t).toMatchObject({ 小計: 103460, 消費税: 10346, 合計: 113806 });', '  });', ...lines(ST.SAMPLE_OK)],
    taxDoc: lines(ST.TAX_DOC_OK),
    taxFix: ['  }', '  for (const r of RATES) by[r].消費税 = Math.floor((by[r].対象 * parseInt(r, 10)) / 100);'],
    customer: custOk.slice(1), // the doc comment stays
    date: [...lines(ST.finished(ST.DATE)), ''], // + the last newline
    dateTest: [...lines(ST.finished(ST.DTEST)), ''],
    importDate: ["import { lineAmount, totals } from './calc';", ...lines(ST.IMPORT_DATE)],
    past: lines(ST.PAST_OK),
  },
  want: {
    [ST.TESTS]: ST.text(ST.TESTS, 1),
    [ST.CALC]: ST.text(ST.CALC, 2),
    [ST.DESKTOP]: [ST.text(ST.DESKTOP, 3), ST.text(ST.DESKTOP, 4)],
    [ST.DATE]: ST.finished(ST.DATE),
    [ST.DTEST]: ST.finished(ST.DTEST),
  },
  openDirs: ['src', 'tests'],
  extraDirs: ['src/types'],
});
