/*
 * 案件管理アプリ（12）の JavaScript カスタマイズ
 *   - 見積明細の金額・小計・消費税（税率ごと）・合計を、入力しながら計算する
 *   - 取引先コードを入れたら、取引先マスタ（11）から取引先名と支払条件を入れる
 *   - 受注予定日に過去の日付を入れて保存できないようにする
 */
import { lineAmount, totals } from './calc';
import { isPast } from './date';

type Anken = kintone.types.SavedAnken;
const CUSTOMER_APP = 11;
const onEdit = (...types: string[]) => types.flatMap((t) => [`app.record.create.${t}`, `app.record.edit.${t}`]);

/** 計算で入れるフィールドは、手で変えられないようにする */
function lock(record: Anken) {
  for (const code of ['取引先名', '支払条件', '小計', '消費税', '合計'] as const) record[code].disabled = true;
  for (const row of record.見積明細.value) row.value.金額.disabled = true;
}

/** 見積明細の金額 → 小計・消費税・合計 */
function recalc(record: Anken) {
  const lines = record.見積明細.value.map((row) => {
    const amount = lineAmount(row.value.単価.value, row.value.数量.value);
    row.value.金額.value = amount === null ? '' : String(amount);
    return { amount: amount ?? 0, rate: row.value.税率.value };
  });
  const t = totals(lines);
  record.小計.value = String(t.小計);
  record.消費税.value = String(t.消費税);
  record.合計.value = String(t.合計);
}

kintone.events.on(onEdit('show'), (event) => {
  lock(event.record);
  return event;
});

kintone.events.on(onEdit('change.単価', 'change.数量', 'change.税率', 'change.見積明細'), (event) => {
  recalc(event.record);
  lock(event.record);
  return event;
});

/** 取引先マスタから取引先名と支払条件を入れる（ルックアップと違い、「取得」を押さなくても入る） */
async function fillCustomer(code: string) {
  const resp = await kintone.api(kintone.api.url('/k/v1/records.json', true), 'GET', {
    app: CUSTOMER_APP,
    query: `取引先コード = "${code.replace(/"/g, '\\"')}" limit 1`,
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

kintone.events.on(onEdit('submit'), (event) => {
  const date = event.record.受注予定日.value;
  if (date && isPast(date)) event.record.受注予定日.error = '過去の日付は入れられません';
  return event;
});
