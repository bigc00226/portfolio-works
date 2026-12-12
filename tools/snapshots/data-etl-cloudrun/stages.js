/*
 * The stages of the data-etl-cloudrun project (project/ = the finished code) — the three mistakes as first written, then
 * fixed in the order of the video. Used by capture.js and build-files.js.
 *
 *   0  as first written: fetch_orders() stops before adding the last page (13 pages: 1,200 of 1,206 orders → the count
 *      check fails); the orders are appended to raw_ec.orders (a second run doubles them); an exception is logged and the
 *      job still ends with code 0 (Cloud Run records a success, nobody is told)
 *   1  every page, the last one included
 *   2  the orders go to raw_ec.orders_stage, then MERGE by order_id (sql/merge_orders.sql, new)
 *   3  a failure is recorded, notified (#data-alerts) and ends with code 1
 */
const path = require('path');
const L = require('../_data/lib');

const EC = 'etl/ec_api.py', LOAD = 'etl/load.py', MAIN = 'etl/main.py', MERGE = 'sql/merge_orders.sql';
const LOOP_OK = [
  '    while True:',
  '        page = _get("/v1/orders", params)',
  '        orders += page["orders"]',
  '        if not page["next_cursor"]:  # 最後のページ',
  '            break',
  '        params["cursor"] = page["next_cursor"]',
].join('\n') + '\n';
const LOOP_BAD = [
  '    page = _get("/v1/orders", params)',
  '    while page["next_cursor"]:',
  '        orders += page["orders"]',
  '        params["cursor"] = page["next_cursor"]',
  '        page = _get("/v1/orders", params)',
].join('\n') + '\n';
const LOAD_OK = [
  '    wh.replace("raw_ec.orders_stage", ORDER_COLS, rows)  # 作業用のテーブルを毎回入れ替える',
  '    wh.query(MERGE_ORDERS)  # 受注番号で突き合わせて更新・追加（何度実行しても同じ）',
].join('\n') + '\n';
const LOAD_BAD = '    wh.insert("raw_ec.orders", ORDER_COLS, rows)\n';
const MERGE_CONST = 'MERGE_ORDERS = Path(__file__).parent.parent.joinpath("sql", "merge_orders.sql").read_text(encoding="utf-8")\n';
const IMPORT_PATH = 'import datetime as dt\nfrom pathlib import Path\n';
const EXC_OK = [
  '    except Exception as e:',
  '        log.exception("取り込みに失敗しました")',
  '        finish_run(wh, run, "FAILED", error=f"{type(e).__name__}: {e}")',
  '        notify(run, e)',
  '        return 1  # 失敗で終わる（Cloud Run が記録して再試行する）',
].join('\n') + '\n';
const EXC_BAD = [
  '    except Exception as e:',
  '        log.error("取り込みに失敗しました：%s", e)',
  '        finish_run(wh, run, "FAILED", error=f"{type(e).__name__}: {e}")',
  '        return 0',
].join('\n') + '\n';
const IMPORT_RUNLOG_OK = 'from .runlog import finish_run, notify, start_run\n';
const IMPORT_RUNLOG_BAD = 'from .runlog import finish_run, start_run\n';

const VARIANTS = {
  [EC]: [[1, LOOP_OK, LOOP_BAD]],
  [LOAD]: [[2, LOAD_OK, LOAD_BAD], [2, MERGE_CONST, ''], [2, IMPORT_PATH, 'import datetime as dt\n']],
  [MAIN]: [[3, EXC_OK, EXC_BAD], [3, IMPORT_RUNLOG_OK, IMPORT_RUNLOG_BAD]],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS, { absent: [[MERGE, 1]] }),
  EC, LOAD, MAIN, MERGE, LOOP_OK, LOAD_OK, MERGE_CONST, EXC_OK,
};
