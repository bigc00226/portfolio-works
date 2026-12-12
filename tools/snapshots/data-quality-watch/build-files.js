/*
 * public/videos/data-quality-watch/js/files.js — what VS Code shows and types, from the real project (project/ + stages.js).
 *
 *   node tools/snapshots/data-quality-watch/build-files.js
 *
 * Stage 0 with one place still to write: the body of the volume check (dqwatch/checks.py, typed as first written). .env is
 * the project's .env.example (git-ignored; the development values).
 */
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
L.buildFiles('data-quality-watch', ST, {
  extraFiles: { '.env': ST.text('.env.example', 0) },
  holes: {
    volume: { file: ST.CHECKS, from: '    """件数：前の日と比べる"""', to: '    return abs(change) <= conf["volume"]', todo: '    # TODO: 件数のチェック（比べる日の件数から ±volume を超えたら失敗）' },
  },
  typed: {
    volOk: lines(ST.VOL_OK),
    scriptOk: lines(ST.SCRIPT_OK),
  },
  want: {
    [ST.CHECKS]: [ST.text(ST.CHECKS, 0), ST.text(ST.CHECKS, 1)],
    [ST.YAML]: ST.text(ST.YAML, 2),
    [ST.COST]: ST.text(ST.COST, 3),
  },
  openDirs: ['dqwatch', 'devtools', 'sql'],
  extraDirs: ['.venv', 'data'],
});
