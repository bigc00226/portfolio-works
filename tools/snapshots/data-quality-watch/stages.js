/*
 * The stages of the data-quality-watch project (project/ = the finished code) — the three mistakes as first written, then
 * fixed in the order of the video. Used by capture.js and build-files.js.
 *
 *   0  as first written: the volume check compares a day with the day before (weekends are busier: every Saturday and
 *      Monday fails in a 28-day backtest); the day to check is DATE_SUB(CURRENT_DATE(), …) — UTC, so at 7:00 in Japan it
 *      is the day before yesterday and a missing load goes unnoticed; the cost by user sums every job of
 *      INFORMATION_SCHEMA.JOBS, the scripts' parent rows (the sum of their child jobs) too — the load job counted twice
 *   1  the volume check compares with the median of the same weekday of the past 4 weeks
 *   2  the day is DATE_SUB(CURRENT_DATE("Asia/Tokyo"), …)
 *   3  statement_type != "SCRIPT"
 */
const path = require('path');
const L = require('../_data/lib');

const CHECKS = 'dqwatch/checks.py', YAML = 'checks.yaml', COST = 'sql/cost_by_user.sql';
const VOL_OK = [
  '    """件数：同じ曜日の過去 4 週の中央値と比べる（週末は平日より多い）"""',
  '    weeks = [day - WEEK * w for w in range(1, 5)]',
  '    c = counts(wh, table, conf["date"], [day, *weeks])',
  '    n, base = c.get(day, 0), statistics.median(c.get(d, 0) for d in weeks)',
].join('\n') + '\n';
const VOL_BAD = [
  '    """件数：前の日と比べる"""',
  '    prev = day - dt.timedelta(days=1)',
  '    c = counts(wh, table, conf["date"], [day, prev])',
  '    n, base = c.get(day, 0), c.get(prev, 0)',
].join('\n') + '\n';
const IMPORT_OK = 'import datetime as dt\nimport statistics\n';
const WEEK_OK = 'WEEK = dt.timedelta(weeks=1)\n\n';
const DAY_OK = 'day: DATE_SUB(CURRENT_DATE("Asia/Tokyo"), INTERVAL 1 DAY)';
const DAY_BAD = 'day: DATE_SUB(CURRENT_DATE(), INTERVAL 1 DAY)';
const SCRIPT_OK = '  AND statement_type != "SCRIPT"  -- 親のスクリプトの行は、子のジョブの合計（足すと二重になる）\n';

const VARIANTS = {
  [CHECKS]: [[1, VOL_OK, VOL_BAD], [1, IMPORT_OK, 'import datetime as dt\n'], [1, WEEK_OK, '']],
  [YAML]: [[2, DAY_OK, DAY_BAD]],
  [COST]: [[3, SCRIPT_OK, '']],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS),
  CHECKS, YAML, COST, VOL_OK, IMPORT_OK, WEEK_OK, DAY_OK, SCRIPT_OK,
};
