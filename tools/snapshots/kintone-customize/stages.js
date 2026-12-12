/*
 * The stages of the kintone-customize project (project/ = the finished code) — the mistakes as first written, then fixed
 * in the order of the video. Used by capture.js (runs the real project at each stage) and build-files.js.
 *
 *   0  as first written: the consumption tax is rounded down line by line and added up (the invoice rule is once per tax
 *      rate); the 取引先コード handler is an async function — it returns a Promise, which the change event does not wait
 *      for, so 取引先名 / 支払条件 stay empty; the 受注予定日 check is new Date(date) < new Date() (a date field's
 *      YYYY-MM-DD is read as 0:00 UTC = 9:00 in Japan — today becomes "past" after 9 o'clock)
 *   1  tests/calc.test.ts: the accounting team's sample (10% and 8% in one estimate) — fails
 *   2  calc.ts: the tax once per rate
 *   3  desktop.ts: the change handler returns the event; the master is read after it, record.get / set after the await
 *   4  src/date.ts + tests/date.test.ts (the date as a string, today in Japan); desktop.ts uses isPast
 */
const path = require('path');
const L = require('../_data/lib');

const CALC = 'src/calc.ts', DESKTOP = 'src/desktop.ts', TESTS = 'tests/calc.test.ts', DATE = 'src/date.ts', DTEST = 'tests/date.test.ts';

const TAX_DOC_OK = '/** 小計・消費税・合計。消費税は税率ごとに合計してから、1 回だけ 1 円未満を切り捨てる */\n';
const TAX_DOC_BAD = '/** 小計・消費税・合計。消費税は明細ごとに出して足す */\n';
const TAX_OK = `    by[r].対象 += l.amount;
  }
  for (const r of RATES) by[r].消費税 = Math.floor((by[r].対象 * parseInt(r, 10)) / 100);
`;
const TAX_BAD = `    by[r].対象 += l.amount;
    by[r].消費税 += Math.floor((l.amount * parseInt(r, 10)) / 100);
  }
`;

const SAMPLE_OK = `
  test('経理の見本：10% と 8%（軽減税率）が混ざった見積', () => {
    const t = totals([
      { amount: 89600, rate: '10%' }, // 事務用チェア 12,800 × 7
      { amount: 13860, rate: '10%' }, // デスクマット 1,980 × 7
      { amount: 3174, rate: '8%' }, // ミネラルウォーター 1,058 × 3
      { amount: 5960, rate: '8%' }, // コーヒー豆 2,980 × 2
    ]);
    expect(t.税率ごと['10%']).toEqual({ 対象: 103460, 消費税: 10346 });
    expect(t.税率ごと['8%']).toEqual({ 対象: 9134, 消費税: 730 });
    expect(t.消費税).toBe(11076);
    expect(t.合計).toBe(123670);
  });
`;

const CUSTOMER_OK = `/** 取引先マスタから取引先名と支払条件を入れる（ルックアップと違い、「取得」を押さなくても入る） */
async function fillCustomer(code: string) {
  const resp = await kintone.api(kintone.api.url('/k/v1/records.json', true), 'GET', {
    app: CUSTOMER_APP,
    query: \`取引先コード = "\${code.replace(/"/g, '\\\\"')}" limit 1\`,
    fields: ['取引先名', '支払条件'],
  });
  const c = resp.records[0];
  // 値を変更したときのイベントは Promise を待たない：await のあとは record.get / set で入れる
  const { record } = kintone.app.record.get() as { record: Anken };
  record.取引先名.value = c ? c.取引先名.value : '';
  record.支払条件.value = c ? c.支払条件.value : '';
  kintone.app.record.set({ record });
}

kintone.events.on(onEdit('change.取引先コード'), (event) => {
  const code = event.record.取引先コード.value.trim();
  if (code) void fillCustomer(code);
  return event;
});
`;
const CUSTOMER_BAD = `/** 取引先マスタから取引先名と支払条件を入れる（ルックアップと違い、「取得」を押さなくても入る） */
kintone.events.on(onEdit('change.取引先コード'), async (event) => {
  const code = event.record.取引先コード.value.trim();
  const resp = await kintone.api(kintone.api.url('/k/v1/records.json', true), 'GET', {
    app: CUSTOMER_APP,
    query: \`取引先コード = "\${code.replace(/"/g, '\\\\"')}" limit 1\`,
    fields: ['取引先名', '支払条件'],
  });
  const c = resp.records[0];
  event.record.取引先名.value = c ? c.取引先名.value : '';
  event.record.支払条件.value = c ? c.支払条件.value : '';
  return event;
});
`;

const IMPORT_DATE = "import { isPast } from './date';\n";
const PAST_OK = '  if (date && isPast(date)) event.record.受注予定日.error = \'過去の日付は入れられません\';\n';
const PAST_BAD = '  if (date && new Date(date) < new Date()) event.record.受注予定日.error = \'過去の日付は入れられません\';\n';

const VARIANTS = {
  [CALC]: [[2, TAX_DOC_OK, TAX_DOC_BAD], [2, TAX_OK, TAX_BAD]],
  [TESTS]: [[1, SAMPLE_OK, '']],
  [DESKTOP]: [[3, CUSTOMER_OK, CUSTOMER_BAD], [4, IMPORT_DATE, ''], [4, PAST_OK, PAST_BAD]],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS, { absent: [[DATE, 3], [DTEST, 3], ['src/types/anken.d.ts', 0]] }),
  CALC, DESKTOP, TESTS, DATE, DTEST, TAX_DOC_OK, TAX_OK, SAMPLE_OK, CUSTOMER_OK, CUSTOMER_BAD, IMPORT_DATE, PAST_OK,
};
