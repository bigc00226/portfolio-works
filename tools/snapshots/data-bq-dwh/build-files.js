/*
 * public/videos/data-bq-dwh/js/files.js — what VS Code shows and types in the video, from the real project (project/ +
 * stages.js): the code on screen is the code that ran (capture.js).
 *
 *   node tools/snapshots/data-bq-dwh/build-files.js
 *
 * Stage 0 with two places still to write: the body of to_bq() (loader/convert.py, typed as first written) and the mart's
 * CREATE TABLE (sql/ddl/30_mart.sql). The dump (dumps/, 63 MB, git-ignored) shows its first lines; its INSERT lines (about
 * 1 MB each) are cut after 400 characters.
 */
const fs = require('fs');
const path = require('path');
const L = require('../_data/lib');
const ST = require('./stages');

const DUMP = 'C:/Users/Administrator/Documents/movie-work/data-bq-dwh/mihon-dwh/dumps/mihon_core_20261101.sql';
const head = [];
{
  const fd = fs.openSync(DUMP, 'r'); const buf = Buffer.alloc(4 * 1024 * 1024); const n = fs.readSync(fd, buf, 0, buf.length, 0); fs.closeSync(fd);
  for (const l of buf.slice(0, n).toString('utf8').split('\n')) {
    head.push(l.length > 400 ? l.slice(0, 400) + ' …' : l);
    if (head.length >= 140) break;
  }
}
L.buildFiles('data-bq-dwh', ST, {
  skip: [/^tools\/bq_local\.py$/],
  extraFiles: {
    'dumps/mihon_core_20261101.sql': head.join('\n'),
    'tools/bq_local.py': ST.text('tools/bq_local.py', 0),
  },
  holes: {
    convert: { file: ST.CONVERT, from: '    if value is None:', to: '    return value', todo: '    # TODO: 型ごとに変換（DATETIME・TINYINT(1)）' },
    mart: { file: 'sql/ddl/30_mart.sql', from: 'CREATE OR REPLACE TABLE', to: 'GROUP BY sales_date', todo: null },
  },
  typed: {
    zero: ['        if value.startswith("0000-00-00"):  # MySQL のゼロ日付は「値なし」', '            return ""'],
    tz: ST.TZ_OK.replace(/\n$/, '').split('\n'),
    imp: ['from zoneinfo import ZoneInfo', '', 'JST = ZoneInfo("Asia/Tokyo")  # 基幹の DATETIME は日本時間（時刻の帯なし）'],
    range: ST.RANGE_OK.replace(/\n$/, '').split('\n'),
  },
  want: {
    [ST.CONVERT]: [ST.text(ST.CONVERT, 0), ST.text(ST.CONVERT, 1), ST.text(ST.CONVERT, 2)],
    'sql/ddl/30_mart.sql': ST.text('sql/ddl/30_mart.sql', 0),
    [ST.REPORT]: ST.text(ST.REPORT, 3),
  },
  openDirs: ['loader', 'sql', 'sql/ddl'],
  extraDirs: ['.venv', 'data'],
});
