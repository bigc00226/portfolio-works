/*
 * public/videos/kintone-plugin/js/files.js — what VS Code shows and types in the video, from the real project
 * (project/ + stages.js): the code on screen is the code that ran (capture.js).
 *
 *   node tools/snapshots/kintone-plugin/build-files.js
 *
 * Stage 0 (as first written). The fixes are typed over the lines as first written. data/syukujitsu.csv (Shift_JIS, as
 * downloaded from the Cabinet Office) and image/icon.png are in the tree but not opened; dev-data/apps.json and
 * js/holidays.js appear when the seed and `npm run holidays` write them (their text is in js/runs.js meta, as written).
 */
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');

L.buildFiles('kintone-plugin', ST, {
  extraFiles: { 'data/syukujitsu.csv': '', 'image/icon.png': '' },
  typed: {
    toKey: lines(ST.TOKEY_OK),
    tHolidays: [...lines(ST.T_HOLIDAYS), ''],
    split: lines(ST.SPLIT_OK),
    key: lines(ST.KEY_OK),
    closedFn: lines(ST.CLOSED_FN),
    isRet: lines(ST.IS_RET_OK),
    tClosed: [...lines(ST.T_CLOSED), ''],
    dClosed: lines(ST.D_CLOSED),
    dDue: lines(ST.D_DUE_OK).slice(1),
    hClosed: lines(ST.H_CLOSED),
    cssClosed: [...lines(ST.CSS_CLOSED), ''],
    cEl: lines(ST.C_EL),
    cLoad: lines(ST.C_LOAD),
    cCheck: lines(ST.C_CHECK),
    cSave: lines(ST.C_SAVE),
  },
  want: {
    [ST.EIGYOBI]: [ST.text(ST.EIGYOBI, 1), ST.text(ST.EIGYOBI, 4)],
    [ST.TESTS]: [ST.text(ST.TESTS, 2), ST.text(ST.TESTS, 4)],
    [ST.HOLIDAYS]: [ST.text(ST.HOLIDAYS, 3)],
    [ST.DESKTOP]: [ST.text(ST.DESKTOP, 4)],
    [ST.CONFIG]: [ST.text(ST.CONFIG, 4)],
    [ST.HTML]: [ST.text(ST.HTML, 4)],
    [ST.CSS]: [ST.text(ST.CSS, 4)],
    [ST.MANIFEST]: [ST.text(ST.MANIFEST, 4)],
  },
  openDirs: ['js', 'scripts', 'tests'],
});
