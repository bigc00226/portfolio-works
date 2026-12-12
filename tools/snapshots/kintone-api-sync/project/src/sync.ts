/**
 * 基幹システムの取引先 CSV → kintone の取引先マスタ（毎晩 22:00 に実行）
 *   npm run sync -- <CSV のファイル>
 */
import { KintoneRestAPIClient } from '@kintone/rest-api-client';
import { readRows } from './csv';
import { OWNED, diff, toRecord, type Fields } from './record';

const app = process.env.KINTONE_APP_ID!;
const client = new KintoneRestAPIClient({
  baseUrl: process.env.KINTONE_BASE_URL,
  auth: { apiToken: process.env.KINTONE_API_TOKEN! },
});

/** kintone の取引先を全件（offset は 10,000 までなので、レコード ID の順に 500 件ずつ：getAllRecords） */
async function fetchAll(): Promise<Fields[]> {
  return client.record.getAllRecords({ app, fields: ['$id', ...OWNED] });
}

const file = process.argv[2];
const rows = readRows(file);
console.log(`CSV：${rows.length.toLocaleString()} 行（${file}）`);
const current = await fetchAll();
console.log(`kintone：${current.length.toLocaleString()} 件`);
const byCode = new Map(current.map((r) => [r.取引先コード.value, r]));

const adds: Fields[] = [];
const updates: { id: string; record: Fields }[] = [];
const problems: string[] = [];
let same = 0;
for (const [i, row] of rows.entries()) {
  const { record, errors } = toRecord(row);
  if (errors.length) problems.push(`${i + 2} 行目（${row.取引先コード}）${errors.join('・')}`);
  const cur = byCode.get(row.取引先コード);
  if (!cur) adds.push(record);
  else {
    const changed = diff(cur, record);
    if (Object.keys(changed).length) updates.push({ id: String(cur.$id.value), record: changed });
    else same++;
  }
}
console.log(`追加 ${adds.length.toLocaleString()} 件・更新 ${updates.length.toLocaleString()} 件・変わらない ${same.toLocaleString()} 件`);
for (const p of problems) console.log(`  読めない値（送らない）：${p}`);

await client.record.addAllRecords({ app, records: adds });
await client.record.updateAllRecords({ app, records: updates });
console.log('完了');
