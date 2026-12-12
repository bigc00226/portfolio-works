/*
 * public/videos/data-gcs-ingest/js/files.js — what VS Code shows and types, from the real project (project/ + stages.js).
 *
 *   node tools/snapshots/data-gcs-ingest/build-files.js
 *
 * Stage 0 with one place still to write: the end of parse() (ingest/parse.py, typed as first written). .env is the
 * project's .env.example (git-ignored; the development values). samples/ are the suppliers' files (make_samples.py),
 * read as UTF-8 the way VS Code opens them — sup-b's Shift_JIS shows as mojibake (U+FFFD), as in the editor.
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
const SAMPLES = ['sup-a/asn_20261114.csv', 'sup-a/asn_20261115.csv', 'sup-b/asn_20261115.csv'];
const samples = Object.fromEntries(SAMPLES.map((p) => [`samples/${p}`, fs.readFileSync(path.join(__dirname, 'samples', p)).toString('utf8').replace(/\r\n/g, '\n')]));
L.buildFiles('data-gcs-ingest', ST, {
  extraFiles: { '.env': ST.text('.env.example', 0), ...samples },
  holes: {
    loop: { file: ST.PARSE, from: '    good, bad = [], []', to: '    return good, bad', todo: '    # TODO: 1 行ずつスキーマと照らして、正しい行（good）と不正な行（bad）に分ける' },
  },
  typed: {
    loopOk: lines(ST.LOOP_OK),
    dateOk: lines(ST.DATE_OK),
    encYaml: lines(ST.ENC_YAML),
    writeFn: ['', '', ...lines(ST.WRITE_FN).slice(0, 4)],
  },
  want: {
    [ST.PARSE]: [ST.text(ST.PARSE, 0), ST.text(ST.PARSE, 1), ST.text(ST.PARSE, 2)],
    [ST.YAML]: ST.text(ST.YAML, 3),
    [ST.LOAD]: [ST.text(ST.LOAD, 3), ST.text(ST.LOAD, 4)],
  },
  openDirs: ['ingest', 'samples', 'samples/sup-a', 'samples/sup-b', 'sql', 'sql/check', 'sql/ddl'],
  extraDirs: ['.venv', 'data'],
});
