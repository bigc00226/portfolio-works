/*
 * The stages of the data-bq-dwh project (project/ = the finished code) — the three mistakes as first written, then fixed in
 * the order of the video. Used by capture.js (runs the real project at each stage) and build-files.js (what VS Code shows).
 *
 *   0  as first written: to_bq() turns a DATETIME into "2026-10-31 23:30:00" (no time zone → BigQuery reads it as UTC) and
 *      does not know MySQL's zero date ('0000-00-00 00:00:00'); the monthly report compares FORMAT_DATE() of the partition
 *      column (no partition elimination: an error on a table with require_partition_filter)
 *   1  zero dates → NULL (empty CSV value)
 *   2  the DATETIME read as Japan time (Asia/Tokyo) → "2026-10-31 23:30:00+09:00"
 *   3  the report filters the partition column itself (a date range)
 */
const path = require('path');
const L = require('../_data/lib');

const CONVERT = 'loader/convert.py', REPORT = 'sql/reports/monthly_store_sales.sql';
const ZERO_OK = '    if mysql_type == "datetime":\n        if value.startswith("0000-00-00"):  # MySQL のゼロ日付は「値なし」\n            return ""\n';
const ZERO_BAD = '    if mysql_type == "datetime":\n';
const TZ_OK = '        local = dt.datetime.fromisoformat(value).replace(tzinfo=JST)  # 日本時間の時刻として\n        return local.isoformat(sep=" ")  # 2026-10-31 23:30:00+09:00\n';
const TZ_BAD = '        return dt.datetime.fromisoformat(value).isoformat(sep=" ")  # 2026-10-31 23:30:00\n';
const IMPORT_OK = 'import datetime as dt\nfrom zoneinfo import ZoneInfo\n\nJST = ZoneInfo("Asia/Tokyo")  # 基幹の DATETIME は日本時間（時刻の帯なし）\n';
const IMPORT_BAD = 'import datetime as dt\n';
const RANGE_OK = 'WHERE d.sales_date >= @month_start\n  AND d.sales_date < DATE_ADD(@month_start, INTERVAL 1 MONTH)\n';
const RANGE_BAD = "WHERE FORMAT_DATE('%Y-%m', d.sales_date) = FORMAT_DATE('%Y-%m', @month_start)\n";

const VARIANTS = {
  [CONVERT]: [[1, ZERO_OK, ZERO_BAD], [2, TZ_OK, TZ_BAD], [2, IMPORT_OK, IMPORT_BAD]],
  [REPORT]: [[3, RANGE_OK, RANGE_BAD]],
};

module.exports = { ...L.stages(path.join(__dirname, 'project'), VARIANTS), CONVERT, REPORT, ZERO_OK, TZ_OK, TZ_BAD, IMPORT_OK, RANGE_OK, RANGE_BAD };
