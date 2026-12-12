/*
 * The stages of the kintone-api-sync project (project/ = the finished code) — the mistakes as first written, then fixed
 * in the order of the video. Used by capture.js (runs the real project at each stage) and build-files.js.
 *
 *   0  as first written: kintone's records are read with a hand-written offset loop (500 at a time — the offset may not
 *      be over 10,000, so the 22nd request fails with 12,180 records); every CSV row is sent as it is (与信限度額 typed by
 *      hand in the core system — "1,200,000" — is not a number for kintone) and every existing record is updated with
 *      every column, 担当営業 included (担当営業 is kintone's: the sales team changes it there)
 *   1  sync.ts: getAllRecords (by record ID, no offset)
 *   2  record.ts: toAmount (full-width, thousands separators, 円) and the values that cannot be read are reported, not
 *      sent; tests for it; sync.ts lists them
 *   3  record.ts: OWNED (the core system's columns only — no 担当営業) and diff; sync.ts reads only those fields and
 *      updates only the records that changed; a test for diff
 */
const path = require('path');
const L = require('../_data/lib');

const SYNC = 'src/sync.ts', RECORD = 'src/record.ts', TESTS = 'tests/record.test.ts';

/* ---- sync.ts */
const FETCH_OK = `/** kintone の取引先を全件（offset は 10,000 までなので、レコード ID の順に 500 件ずつ：getAllRecords） */
async function fetchAll(): Promise<Fields[]> {
  return client.record.getAllRecords({ app });
}
`;
const FETCH_BAD = `/** kintone の取引先を全件（500 件ずつ） */
async function fetchAll(): Promise<Fields[]> {
  const all: Fields[] = [];
  for (let offset = 0; ; offset += 500) {
    const { records } = await client.record.getRecords({ app, query: \`order by $id asc limit 500 offset \${offset}\` });
    all.push(...records);
    if (records.length < 500) return all;
  }
}
`;
const LOOP_HEAD_OK = `for (const [i, row] of rows.entries()) {
  const { record, errors } = toRecord(row);
  if (errors.length) problems.push(\`\${i + 2} 行目（\${row.取引先コード}）\${errors.join('・')}\`);
`;
const LOOP_HEAD_BAD = `for (const row of rows) {
  const record = toRecord(row);
`;
const BRANCH_OK = `  if (!cur) adds.push(record);
  else {
    const changed = diff(cur, record);
    if (Object.keys(changed).length) updates.push({ id: String(cur.$id.value), record: changed });
    else same++;
  }
`;
const BRANCH_BAD = `  if (cur) updates.push({ id: String(cur.$id.value), record });
  else adds.push(record);
`;
const PROBLEMS_OUT = 'for (const p of problems) console.log(`  読めない値（送らない）：${p}`);\n';

/* ---- record.ts */
const OWNED_OK = `/** 同期する項目：基幹が正の項目だけ。担当営業・メモは kintone で営業が変えるので入れない */
export const OWNED = ['取引先コード', '取引先名', '住所', '与信限度額', '支払条件', '取引区分', '基幹更新日'];

`;
const AMOUNT_OK = `/** 金額 → 数値フィールドの値。全角・桁区切りのカンマ・「円」は直し、読めなければ null */
export function toAmount(s: string): string | null {
  const t = s.normalize('NFKC').replace(/[,\\s円]/g, '');
  if (t === '') return '';
  return /^\\d+$/.test(t) ? String(Number(t)) : null;
}

`;
const TANTO = "    担当営業: { value: row.担当者コード ? [{ code: row.担当者コード }] : [] },\n";
const TO_RECORD_OK = `/** CSV の 1 行 → 取引先マスタのレコード（読めない値は送らずに errors へ） */
export function toRecord(row: Row): { record: Fields; errors: string[] } {
  const errors: string[] = [];
  const record: Fields = {
    取引先コード: { value: row.取引先コード },
    取引先名: { value: row.取引先名 },
    住所: { value: row.住所 },
    支払条件: { value: row.支払条件 },
    取引区分: { value: row.取引区分 },
${TANTO}    基幹更新日: { value: row.更新日.replaceAll('/', '-') },
  };
  const amount = toAmount(row.与信限度額);
  if (amount === null) errors.push(\`与信限度額「\${row.与信限度額}」\`);
  else record.与信限度額 = { value: amount };
  return { record, errors };
}
`;
const TO_RECORD_BAD = `/** CSV の 1 行 → 取引先マスタのレコード */
export function toRecord(row: Row): Fields {
  return {
    取引先コード: { value: row.取引先コード },
    取引先名: { value: row.取引先名 },
    住所: { value: row.住所 },
    与信限度額: { value: row.与信限度額 },
    支払条件: { value: row.支払条件 },
    取引区分: { value: row.取引区分 },
${TANTO}    基幹更新日: { value: row.更新日.replaceAll('/', '-') },
  };
}
`;
const DIFF_OK = `
/** kintone の今の値と比べて、変わった項目だけ（変わっていなければ空） */
export function diff(current: Fields, record: Fields): Fields {
  const out: Fields = {};
  for (const [code, f] of Object.entries(record)) if (current[code]?.value !== f.value) out[code] = f;
  return out;
}
`;

/* ---- tests */
const T_AMOUNT = `
describe('toAmount', () => {
  it('全角・桁区切りのカンマ・「円」を直す', () => {
    expect(toAmount('1,200,000')).toBe('1200000');
    expect(toAmount('３，０００，０００')).toBe('3000000');
    expect(toAmount('800,000円')).toBe('800000');
  });
  it('空は空のまま、読めない値は null（送らない）', () => {
    expect(toAmount('')).toBe('');
    expect(toAmount('要確認')).toBeNull();
    expect(toRecord({ ...row, 与信限度額: '要確認' }).errors).toEqual(['与信限度額「要確認」']);
  });
});
`;
const T_DIFF = `
describe('diff', () => {
  it('変わった項目だけ。担当営業は送らない', () => {
    const current = { ...toRecord(row).record, 担当営業: { value: [{ code: 'takahashi' }] } };
    const { record } = toRecord({ ...row, 住所: '虹ヶ丘市栄町 3-1-8' });
    expect(diff(current, record)).toEqual({ 住所: { value: '虹ヶ丘市栄町 3-1-8' } });
    expect(diff(current, toRecord(row).record)).toEqual({});
  });
});
`;
const T_EXPECT_OK = "      与信限度額: { value: '5000000' }, 支払条件: { value: '月末締め翌月末払い' }, 取引区分: { value: '取引中' }, 基幹更新日: { value: '2026-06-13' },\n";
const T_EXPECT_BAD = "      与信限度額: { value: '5000000' }, 支払条件: { value: '月末締め翌月末払い' }, 取引区分: { value: '取引中' }, 担当営業: { value: [{ code: 'ito' }] }, 基幹更新日: { value: '2026-06-13' },\n";

const VARIANTS = {
  [SYNC]: [
    [3, "import { OWNED, diff, toRecord, type Fields } from './record';", "import { toRecord, type Fields } from './record';"],
    [3, "getAllRecords({ app, fields: ['$id', ...OWNED] })", 'getAllRecords({ app })'],
    [1, FETCH_OK, FETCH_BAD],
    [3, 'const problems: string[] = [];\nlet same = 0;\n', 'const problems: string[] = [];\n'],
    [2, 'const problems: string[] = [];\n', ''],
    [2, LOOP_HEAD_OK, LOOP_HEAD_BAD],
    [3, BRANCH_OK, BRANCH_BAD],
    [3, '件・変わらない ${same.toLocaleString()} 件`);', '件`);'],
    [2, PROBLEMS_OUT, ''],
  ],
  [RECORD]: [
    [3, OWNED_OK, ''],
    [2, AMOUNT_OK, ''],
    [3, "    取引区分: { value: row.取引区分 },\n    基幹更新日", `    取引区分: { value: row.取引区分 },\n${TANTO}    基幹更新日`],
    [2, TO_RECORD_OK, TO_RECORD_BAD],
    [3, DIFF_OK, ''],
  ],
  [TESTS]: [
    [3, "import { diff, toAmount, toRecord } from '../src/record';", "import { toAmount, toRecord } from '../src/record';"],
    [2, "import { toAmount, toRecord } from '../src/record';", "import { toRecord } from '../src/record';"],
    [2, '    expect(toRecord(row).record).toEqual({', '    expect(toRecord(row)).toEqual({'],
    [3, T_EXPECT_OK, T_EXPECT_BAD],
    [3, T_DIFF, ''],
    [2, T_AMOUNT, ''],
  ],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS),
  SYNC, RECORD, TESTS, FETCH_OK, LOOP_HEAD_OK, BRANCH_OK, PROBLEMS_OUT, OWNED_OK, AMOUNT_OK, TO_RECORD_OK, TANTO, DIFF_OK, T_AMOUNT, T_DIFF, T_EXPECT_OK,
};
