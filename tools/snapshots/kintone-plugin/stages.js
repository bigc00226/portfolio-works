/*
 * The stages of the kintone-plugin project (project/ = the finished code) — the mistakes as first written, then fixed
 * in the order of the video. Used by capture.js (runs the real project at each stage) and build-files.js.
 *
 *   0  as first written: toKey is d.toISOString().slice(0, 10) — the date in UTC, so 0:00 in Japan is the day before
 *      (every due date one day early); scripts/holidays.mjs turns the CSV's 2026/1/1 into 2026-1-1 (the Cabinet
 *      Office CSV does not pad the month and day with zeros, so only dates like 11/23 match); no company holidays
 *      (年末年始 12/29–1/3 were thought to be in the holiday CSV — only 元日 is); tests: weekends and a month end
 *   1  eigyobi.js: toKey from the local date (getFullYear / getMonth / getDate)
 *   2  tests: 勤労感謝の日 (passes: 11/23 has two digits) and 元日 (fails: 2027-1-1)
 *   3  holidays.mjs: the month and day padded — npm run holidays again
 *   4  the company holidays: closedDays in eigyobi.js (isBusinessDay / addBusinessDays take them), a textarea in the
 *      plugin's settings (checked before setConfig), the test; manifest version 2 (the upload updates the plugin)
 * js/holidays.js is not in project/: npm run holidays writes it (capture.js keeps what it wrote at each stage).
 */
const path = require('path');
const L = require('../_data/lib');

const EIGYOBI = 'js/eigyobi.js', DESKTOP = 'js/desktop.js', CONFIG = 'js/config.js', HTML = 'html/config.html';
const HOLIDAYS = 'scripts/holidays.mjs', TESTS = 'tests/eigyobi.test.js', CSS = 'css/config.css', MANIFEST = 'manifest.json';

/* ---- mistake 1: the date in UTC */
const TOKEY_DOC_OK = "  /** Date → 'YYYY-MM-DD'（その日の日本時間の日付） */\n";
const TOKEY_DOC_BAD = "  /** Date → 'YYYY-MM-DD' */\n";
const TOKEY_OK = `    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return \`\${d.getFullYear()}-\${mm}-\${dd}\`;
`;
const TOKEY_BAD = '    return d.toISOString().slice(0, 10);\n';

/* ---- mistake 2: the CSV's dates are not padded */
const SPLIT_OK = "  const [y, m, d] = date.split('/'); // 2026/1/1（ゼロで埋めていない）\n";
const SPLIT_BAD = "  const [y] = date.split('/');\n";
const KEY_OK = "  holidays[`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`] = name;\n";
const KEY_BAD = "  holidays[date.replaceAll('/', '-')] = name; // 2026/11/23 → 2026-11-23\n";
const T_HOLIDAYS = `
test('祝日は数えない：勤労感謝の日（11/23）', () => {
  assert.equal(addBusinessDays('2026-11-20', 1), '2026-11-24');
});

test('祝日は数えない：元日', () => {
  assert.equal(addBusinessDays('2026-12-31', 1), '2027-01-04');
});
`;

/* ---- mistake 3: 年末年始 is not in the holiday CSV (only 元日) — the company holidays */
const CLOSED_FN = `
  /** 会社の休業日（設定の 1 行に 1 日か「開始〜終了」）を日付の Set に。〜は ～ や ~ でもよい */
  function closedDays(text) {
    const days = new Set();
    for (const line of String(text || '').split('\\n')) {
      if (!line.trim()) continue;
      const [from, to = from] = line.trim().split(/[〜～~]/);
      for (let d = fromKey(from); toKey(d) <= to; d.setDate(d.getDate() + 1)) {
        days.add(toKey(d));
      }
    }
    return days;
  }
`;
const IS_SIG_OK = '  function isBusinessDay(d, closed) {\n';
const IS_SIG_BAD = '  function isBusinessDay(d) {\n';
const IS_RET_OK = '    const key = toKey(d);\n    return !HOLIDAYS[key] && !closed.has(key);\n';
const IS_RET_BAD = '    return !HOLIDAYS[toKey(d)];\n';
const ADD_SIG_OK = '  function addBusinessDays(start, n, closed = new Set()) {\n';
const ADD_SIG_BAD = '  function addBusinessDays(start, n) {\n';
const ADD_CALL_OK = '      if (isBusinessDay(d, closed)) left--;\n';
const ADD_CALL_BAD = '      if (isBusinessDay(d)) left--;\n';
const RETURN_OK = '  return { toKey, fromKey, closedDays, isBusinessDay, addBusinessDays };\n';
const RETURN_BAD = '  return { toKey, fromKey, isBusinessDay, addBusinessDays };\n';

const D_CLOSED = '  const closed = Eigyobi.closedDays(config.closed);\n';
const D_DUE_OK = `    record[config.due].value =
      received && n !== undefined
        ? Eigyobi.addBusinessDays(received, n, closed)
        : '';
`;
const D_DUE_BAD = `    record[config.due].value =
      received && n !== undefined ? Eigyobi.addBusinessDays(received, n) : '';
`;

const C_EL = "  const closedEl = document.querySelector('.js-closed'); // 会社の休業日\n";
const C_LOAD = "  closedEl.value = config.closed || '';\n";
const C_CHECK = `    const DAY = String.raw\`\\d{4}-\\d\\d-\\d\\d\`;
    const ok = new RegExp(\`^\${DAY}([〜～~]\${DAY})?$\`);
    const lines = closedEl.value.split('\\n').map((l) => l.trim());
    const bad = lines.find((l) => l && !ok.test(l));
    if (bad) {
      alert(\`休業日の書き方が違います：\${bad}\`);
      return;
    }
`;
const C_SAVE = "      closed: lines.filter(Boolean).join('\\n'),\n";

const H_CLOSED = `    <div class="kintoneplugin-row">
      <div class="kintoneplugin-label">会社の休業日</div>
      <div class="kintoneplugin-desc">1 行に 1 日（2026-12-29）か、期間（2026-12-29〜2027-01-03）。</div>
      <textarea class="js-closed closed-days" rows="4"></textarea>
    </div>
`;
const CSS_CLOSED = `
.closed-days {
  width: 20em;
  padding: 8px;
  border: 1px solid #e3e7e8;
  box-shadow: 1px 1px 1px #f5f5f5 inset;
  font: inherit;
}
`;
const T_IMPORT_OK = "const { addBusinessDays, closedDays } = require('../js/eigyobi.js');\n";
const T_IMPORT_BAD = "const { addBusinessDays } = require('../js/eigyobi.js');\n";
const T_CLOSED = `
test('会社の休業日は数えない：年末年始（12/29〜1/3）', () => {
  const closed = closedDays('2026-12-29〜2027-01-03');
  assert.equal(closed.size, 6);
  assert.deepEqual(closedDays('2026-12-29～2027-01-03'), closed); // Windows の IME の ～
  assert.equal(addBusinessDays('2026-12-25', 3, closed), '2027-01-05');
});
`;
const M_VERSION_OK = '  "version": 2,\n';
const M_VERSION_BAD = '  "version": 1,\n';

const VARIANTS = {
  [EIGYOBI]: [
    [1, TOKEY_DOC_OK, TOKEY_DOC_BAD], [1, TOKEY_OK, TOKEY_BAD],
[4, CLOSED_FN, ''], [4, IS_SIG_OK, IS_SIG_BAD], [4, IS_RET_OK, IS_RET_BAD],
    [4, ADD_SIG_OK, ADD_SIG_BAD], [4, ADD_CALL_OK, ADD_CALL_BAD], [4, RETURN_OK, RETURN_BAD],
  ],
  [HOLIDAYS]: [[3, SPLIT_OK, SPLIT_BAD], [3, KEY_OK, KEY_BAD]],
  [TESTS]: [[2, T_HOLIDAYS, ''], [4, T_IMPORT_OK, T_IMPORT_BAD], [4, T_CLOSED, '']],
  [DESKTOP]: [[4, D_CLOSED, ''], [4, D_DUE_OK, D_DUE_BAD]],
  [CONFIG]: [[4, C_EL, ''], [4, C_LOAD, ''], [4, C_CHECK, ''], [4, C_SAVE, '']],
  [HTML]: [[4, H_CLOSED, '']],
  [CSS]: [[4, CSS_CLOSED, '']],
  [MANIFEST]: [[4, M_VERSION_OK, M_VERSION_BAD]],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS),
  EIGYOBI, DESKTOP, CONFIG, HTML, HOLIDAYS, TESTS, CSS, MANIFEST,
  TOKEY_DOC_OK, TOKEY_OK, TOKEY_BAD, SPLIT_OK, KEY_OK, KEY_BAD, T_HOLIDAYS,
  CLOSED_FN, IS_SIG_OK, IS_RET_OK, ADD_SIG_OK, ADD_CALL_OK, RETURN_OK,
  D_CLOSED, D_DUE_OK, C_EL, C_LOAD, C_CHECK, C_SAVE, H_CLOSED, CSS_CLOSED,
  T_IMPORT_OK, T_CLOSED, M_VERSION_OK,
};
