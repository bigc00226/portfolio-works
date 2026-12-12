/*
 * The stages of the data-gcs-ingest project (project/ = the finished code) — the mistakes as first written, then fixed in
 * the order of the video. Used by capture.js and build-files.js.
 *
 *   0  as first written: parse() means to put a bad row into `bad`, but lets check_row's ValueError out — one bad row fails
 *      the whole file (500, so Eventarc keeps sending it again, and the 115 good rows never arrive); dates must be ISO
 *      (2026-11-18); every file is read as UTF-8; the rows are appended — a second delivery of the same event loads the
 *      file twice
 *   1  a bad row goes to the quarantine with its reason, the rest are loaded
 *   2  dates also as 2026/11/18 (what Excel writes) → the quarantined rows are reprocessed
 *   3  the encoding per supplier (sources.yaml; sup-b is Shift_JIS / cp932) → the quarantined file is reprocessed
 *   4  write(): the rows of the same file (generation) are deleted first — any number of deliveries, the same result
 */
const path = require('path');
const L = require('../_data/lib');

const PARSE = 'ingest/parse.py', LOAD = 'ingest/load.py', YAML = 'sources.yaml';
const LOOP_OK = [
  '        try:',
  '            good.append({**check_row(schema, row), "_row": n})',
  '        except ValueError as e:',
  '            bad.append((n, str(e), row))',
].join('\n') + '\n';
const LOOP_BAD = '        good.append({**check_row(schema, row), "_row": n})\n';
const DATE_OK = '        return dt.date.fromisoformat(text.replace("/", "-"))  # Excel で保存すると 2026/11/18 になる\n';
const DATE_BAD = '        return dt.date.fromisoformat(text)\n';
const ENC_YAML = '    encoding: cp932           # 基幹システムの出力のまま Shift_JIS（Windows の cp932）\n';
const ENC_OK = 'parse(data, src["table"], src.get("encoding", "utf-8-sig"))';
const ENC_BAD = 'parse(data, src["table"])';
const WRITE_FN = [
  'def write(wh, table: str, file: str, columns: list[str], rows: list[tuple]):',
  '    """同じファイル（世代）の行を消してから入れる：同じイベントが何回届いても、結果は同じ"""',
  '    wh.query(f"DELETE FROM `{PROJECT}.{table}` WHERE _file = @file", {"file": file})',
  '    wh.insert(table, columns, rows)',
  '',
  '',
].join('\n') + '\n';
const IMPORT_OK = 'from .config import PROJECT, SCHEMAS, source_of\n';
const IMPORT_BAD = 'from .config import SCHEMAS, source_of\n';

const VARIANTS = {
  [PARSE]: [[1, LOOP_OK, LOOP_BAD], [2, DATE_OK, DATE_BAD]],
  [YAML]: [[3, ENC_YAML, '']],
  [LOAD]: [[3, ENC_OK, ENC_BAD], [4, WRITE_FN, ''], [4, IMPORT_OK, IMPORT_BAD],
    [4, 'write(wh, src["table"], file, ', 'wh.insert(src["table"], '], [4, 'write(wh, QUARANTINE, file, ', 'wh.insert(QUARANTINE, ']],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS),
  PARSE, LOAD, YAML, LOOP_OK, DATE_OK, ENC_YAML, ENC_OK, WRITE_FN,
};
