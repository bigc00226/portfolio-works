/*
 * public/videos/data-filemaker-sync/js/files.js — what VS Code shows and types, from the real project (project/ + stages.js).
 *
 *   node tools/snapshots/data-filemaker-sync/build-files.js
 *
 * Stage 0 with one place still to write: the quotes and the portal「明細」's rows in fmsync/sync.py (typed as first
 * written). .env is the project's .env.example (git-ignored; the development values).
 */
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
L.buildFiles('data-filemaker-sync', ST, {
  extraFiles: { '.env': ST.text('.env.example', 0) },
  holes: {
    portal: { file: ST.SYNC, from: '        quotes, lines = [], []', to: '        print(f"  {config.QUOTES[0]}', todo: '        # TODO: 見積と、ポータル「明細」の行（見積番号を外部キーに）' },
  },
  typed: {
    syncOk: lines(ST.SYNC_OK),
    dateTests: lines(ST.DATE_TESTS),
    isoTest: lines(ST.ISO_TEST),
    todateOk: lines(ST.TODATE_OK),
    getrecOk: lines(ST.GETREC_OK),
    checkDate: lines(ST.CHECK_DATE),
    tokenTest: lines(ST.TOKEN_TEST),
    loginOk: lines(ST.LOGIN_OK),
    getOk: lines(ST.GET_OK),
  },
  want: {
    [ST.SYNC]: [ST.text(ST.SYNC, 0), ST.text(ST.SYNC, 1)],
    [ST.TTR]: ST.text(ST.TTR, 2),
    [ST.TFM]: [ST.text(ST.TFM, 2), ST.text(ST.TFM, 4)],
    [ST.TRANSFORM]: ST.text(ST.TRANSFORM, 3),
    [ST.CLIENT]: [ST.text(ST.CLIENT, 3), ST.text(ST.CLIENT, 5)],
    [ST.CHECK]: ST.text(ST.CHECK, 3),
  },
  openDirs: ['fmsync', 'tools'],
  extraDirs: ['.venv', 'data'],
});
