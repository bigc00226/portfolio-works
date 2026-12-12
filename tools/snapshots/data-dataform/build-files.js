/*
 * public/videos/data-dataform/js/files.js — what VS Code shows and types, from the real project (project/ + stages.js).
 *
 *   node tools/snapshots/data-dataform/build-files.js
 *
 * Stage 0 (the three mistakes as first written) with one place still to write: the SELECT of kpi_daily_sales (typed as
 * first written). The renames of stage 4 and 6 are typed in place (Code.overwrite).
 */
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
L.buildFiles('data-dataform', ST, {
  holes: {
    kpi: { file: ST.KPI, from: 'select', to: 'group by order_date', todo: '-- TODO: 日別の件数・売上・客単価・キャンセル率（キャンセルを除く）' },
  },
  typed: {
    wait: lines(ST.WAIT),
    qualify: lines(ST.QUALIFY),
    key: ['  uniqueKey: ["order_id"],'],
    ciOk: lines(ST.CI_OK),
  },
  want: {
    [ST.STG]: [ST.text(ST.STG, 2), ST.text(ST.STG, 4)],
    [ST.FCT]: [ST.text(ST.FCT, 1), ST.text(ST.FCT, 3), ST.text(ST.FCT, 4)],
    [ST.KPI]: [ST.text(ST.KPI, 0), ST.text(ST.KPI, 1), ST.text(ST.KPI, 6)],
    [ST.CI]: ST.text(ST.CI, 5),
  },
  openDirs: ['definitions', 'definitions/sources', 'definitions/staging', 'definitions/marts', 'includes', 'tools'],
  extraDirs: ['.venv', 'data'],
});
