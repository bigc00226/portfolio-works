/*
 * 案件管理アプリ（12）の JavaScript カスタマイズ
 *   - 見積明細の金額・小計・消費税（税率ごと）・合計を、入力しながら計算する
 *   - 取引先コードを入れたら、取引先マスタ（11）から取引先名と支払条件を入れる
 *   - 受注予定日に過去の日付を入れて保存できないようにする
 *   - 「見積書を作る」：見積書の PDF を作って見積書フィールドに添付し、新しいタブで開く
 */
import { lineAmount, totals } from './calc';
import { isPast, todayJst } from './date';
import { keepFiles, upload } from './files';
import { loadFont } from './font';
import { buildQuotePdf, type Quote } from './pdf';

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

/* ---- 見積書の PDF */
function toQuote(record: Anken): Quote {
  return {
    見積番号: record.レコード番号.value,
    見積日: todayJst(),
    取引先名: record.取引先名.value,
    件名: record.案件名.value,
    担当者: record.担当者.value.map((u) => u.name).join('・'),
    支払条件: record.支払条件.value,
    明細: record.見積明細.value.map(({ value: v }) => ({
      品名: v.品名.value,
      単価: Number(v.単価.value),
      数量: Number(v.数量.value),
      税率: v.税率.value,
      金額: Number(v.金額.value),
    })),
    備考: record.備考.value,
  };
}

async function makeQuote(record: Anken, button: HTMLButtonElement) {
  const tab = window.open('', '_blank'); // 押したときに開いておく（await のあとで開くとポップアップがブロックされる）
  button.disabled = true;
  try {
    const q = toQuote(record);
    const bytes = (await buildQuotePdf(q, await loadFont())) as Uint8Array<ArrayBuffer>;
    const pdf = new Blob([bytes], { type: 'application/pdf' });
    const name = `見積書_${q.見積番号}_${q.見積日.replace(/-/g, '')}.pdf`;
    const fileKey = await upload(name, pdf);
    await kintone.api(kintone.api.url('/k/v1/record.json', true), 'PUT', {
      app: kintone.app.getId(),
      id: record.$id.value,
      revision: record.$revision.value, // 開いたあとに誰かが更新していたらエラー
      record: { 見積書: { value: [...(await keepFiles(record.見積書.value, name)), { fileKey }] } },
    });
    if (tab) tab.location.href = URL.createObjectURL(pdf);
    location.reload();
  } catch (e) {
    tab?.close();
    button.disabled = false;
    alert(`見積書を作れませんでした：${e instanceof Error ? e.message : String(e)}`);
  }
}

kintone.events.on('app.record.detail.show', (event) => {
  const space = kintone.app.record.getHeaderMenuSpaceElement();
  if (space && !space.querySelector('.quote-pdf')) {
    const button = document.createElement('button');
    button.className = 'quote-pdf';
    button.textContent = '見積書を作る';
    button.onclick = () => void makeQuote(event.record, button);
    space.append(button);
  }
  return event;
});
