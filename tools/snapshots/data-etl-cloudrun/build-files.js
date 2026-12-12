/*
 * public/videos/data-etl-cloudrun/js/files.js — what VS Code shows and types, from the real project (project/ + stages.js).
 *
 *   node tools/snapshots/data-etl-cloudrun/build-files.js
 *
 * Stage 0 with one place still to write: the page loop of fetch_orders() (etl/ec_api.py, typed as first written). .env is
 * the project's .env.example (git-ignored; the development values).
 */
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
L.buildFiles('data-etl-cloudrun', ST, {
  extraFiles: { '.env': ST.text('.env.example', 0) },
  holes: {
    loop: { file: ST.EC, from: '    page = _get("/v1/orders", params)', to: '        page = _get("/v1/orders", params)', todo: '    # TODO: 1 ページ 100 件ずつ、cursor で次のページへ' },
  },
  typed: {
    loopOk: lines(ST.LOOP_OK),
    merge: [...lines(ST.finished(ST.MERGE)), ''],
    loadOk: lines(ST.LOAD_OK),
    mergeConst: lines(ST.MERGE_CONST),
    excOk: lines(ST.EXC_OK),
  },
  want: {
    [ST.EC]: [ST.text(ST.EC, 0), ST.text(ST.EC, 1)],
    [ST.LOAD]: ST.text(ST.LOAD, 2),
    [ST.MERGE]: ST.finished(ST.MERGE),
    [ST.MAIN]: ST.text(ST.MAIN, 3),
  },
  openDirs: ['etl', 'devtools'],
  extraDirs: ['.venv', 'data'],
});
