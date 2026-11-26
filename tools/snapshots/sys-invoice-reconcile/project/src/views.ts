import { db } from './db.ts';
import type { Option } from './reconcile.ts';

/* 確認画面の HTML（サーバーで組み立てる） */
type Dep = { id: number; ref: string; amount: number; payer_raw: string; name: string | null; status: string; note: string | null; options: Option[] | null; fee: number; excess: number; invs: string | null };

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const yen = (n: number) => n.toLocaleString('ja-JP');

export async function page(): Promise<string> {
  const deps = (await db.query<Dep>(
    `SELECT d.id, d.ref, d.amount, d.payer_raw, c.name, d.status, d.note, d.options, d.fee, d.excess,
            (SELECT string_agg(invoice_id, ' ' ORDER BY invoice_id) FROM allocations a WHERE a.deposit_id = d.id) AS invs
       FROM deposits d LEFT JOIN customers c ON c.id = d.customer_id ORDER BY d.booked_on, d.ref`)).rows;
  const due = new Map((await db.query<{ id: string; due: string }>("SELECT id, to_char(due_on, 'FMMM/FMDD') AS due FROM invoices")).rows.map((i) => [i.id, i.due]));
  const customers = (await db.query<{ id: string; name: string }>('SELECT id, name FROM customers ORDER BY id')).rows;
  const todo = deps.filter((d) => d.status === 'review' || d.status === 'unmatched');
  const done = deps.filter((d) => d.status === 'matched');
  const n = (s: string) => deps.filter((d) => d.status === s).length;

  const option = (o: Option) =>
    o.lines.map((l) => `${esc(l.invoiceId)} <small>（期日 ${esc(due.get(l.invoiceId))}）</small> ${yen(l.amount)} 円`).join('<i>＋</i>') +
    (o.excess ? `<i>＋</i>前受金 ${yen(o.excess)} 円` : '');
  const card = (d: Dep) => `
    <article class="dp${d.status === 'unmatched' ? ' nm' : ''}" id="d${d.id}">
      <div class="dp-h"><span class="ref">${esc(d.ref)}</span><span class="payer">${esc(d.payer_raw)}</span><span class="to">→</span>
        <b class="cust">${d.name ? esc(d.name) : '得意先が見つからない'}</b><span class="amt">${yen(d.amount)} 円</span></div>
      <p class="why">${esc(d.note)}</p>
      <form method="post" action="/deposits/${d.id}">${d.status === 'unmatched'
        ? `<div class="assign"><select name="customer" required><option value="">得意先を選ぶ</option>${customers.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
           <label class="chk"><input type="checkbox" name="remember" value="1" checked> この振込名義を覚える（次回から自動で特定）</label></div>
           <button type="submit">得意先を決めて消込</button>`
        : `${(d.options ?? []).map((o, i) => `<label class="opt"><input type="radio" name="option" value="${i}"${i === 0 ? ' checked' : ''}><span>${option(o)}</span></label>`).join('')}
           <button type="submit">この内容で消込</button>`}</form>
    </article>`;

  return `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>入金消込の確認 | デモ物産 経理</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap">
<style>${CSS}</style></head>
<body>
<header class="hd"><b class="logo">入金消込</b><span class="co">株式会社デモ物産 経理</span><span class="src">振込入金通知 2026/11/05（サンプル銀行 本店）</span></header>
<main>
  <section class="sum">
    <div><span>取り込んだ入金</span><b>${deps.length} 件</b><small>${yen(deps.reduce((s, d) => s + d.amount, 0))} 円</small></div>
    <div class="ok"><span>消込済み</span><b>${n('matched')} 件</b></div>
    <div class="rv"><span>要確認</span><b>${n('review')} 件</b></div>
    <div class="ng"><span>得意先が不明</span><b>${n('unmatched')} 件</b></div>
  </section>
  <h2>確認が必要な入金 <small>${todo.length} 件</small></h2>
  ${todo.length ? todo.map(card).join('') : '<p class="empty">確認が必要な入金はありません。仕訳の CSV を出力できます（npm run export）。</p>'}
  <h2>消込済み <small>${done.length} 件</small></h2>
  <table class="done"><thead><tr><th>照会番号</th><th>振込依頼人名</th><th>得意先</th><th class="r">金額</th><th>消込先</th><th>メモ</th></tr></thead>
  <tbody>${done.map((d) => `<tr><td>${esc(d.ref)}</td><td class="payer">${esc(d.payer_raw)}</td><td>${esc(d.name)}</td><td class="r">${yen(d.amount)}</td><td>${esc(d.invs)}</td><td>${esc(d.note)}</td></tr>`).join('')}</tbody></table>
</main>
</body></html>`;
}

const CSS = `
* { box-sizing: border-box; }
body { margin: 0; background: #f4f6f9; color: #1f2933; font: 15px/1.6 "Noto Sans JP", "Yu Gothic UI", Meiryo, sans-serif; }
.hd { display: flex; align-items: center; gap: 18px; height: 60px; padding: 0 32px; background: #1f2a44; color: #fff; }
.logo { font-size: 18px; letter-spacing: .06em; }
.co { color: #c8d1e3; }
.src { margin-left: auto; color: #c8d1e3; font-size: 13px; }
main { max-width: 1180px; margin: 24px auto 60px; padding: 0 24px; }
.sum { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.sum div { background: #fff; border: 1px solid #e3e8ef; border-radius: 12px; padding: 12px 18px; display: grid; }
.sum span { color: #5b6878; font-size: 13px; }
.sum b { font-size: 24px; }
.sum small { color: #5b6878; }
.sum .ok b { color: #0f7a55; } .sum .rv b { color: #b45309; } .sum .ng b { color: #b42318; }
h2 { font-size: 17px; margin: 26px 0 10px; }
h2 small { color: #5b6878; font-weight: 500; margin-left: 6px; }
.dp { background: #fff; border: 1px solid #e3e8ef; border-left: 4px solid #d97706; border-radius: 12px; padding: 14px 20px 16px; margin-bottom: 12px; }
.dp.nm { border-left-color: #d92d20; }
.dp-h { display: flex; align-items: baseline; gap: 14px; }
.ref { color: #5b6878; font-variant-numeric: tabular-nums; }
.payer { font-family: Consolas, "MS Gothic", monospace; background: #f1f4f8; padding: 0 8px; border-radius: 6px; }
.to { color: #8a96a8; }
.cust { font-size: 16px; }
.dp.nm .cust { color: #b42318; }
.amt { margin-left: auto; font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
.why { margin: 4px 0 10px; color: #b45309; font-weight: 700; font-size: 14px; }
.dp.nm .why { color: #b42318; }
.opt { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border: 1px solid #e3e8ef; border-radius: 10px; margin-bottom: 6px; cursor: pointer; font-variant-numeric: tabular-nums; }
.opt:has(input:checked) { border-color: #2563eb; background: #eff5ff; }
.opt i { font-style: normal; color: #8a96a8; margin: 0 6px; }
.opt small { color: #5b6878; }
.assign { display: flex; align-items: center; gap: 16px; margin-bottom: 4px; }
.assign select { height: 38px; min-width: 260px; padding: 0 10px; border: 1px solid #cdd5e0; border-radius: 8px; font: inherit; background: #fff; }
.chk { color: #3d4a5c; font-size: 14px; }
button { margin-top: 8px; height: 38px; padding: 0 20px; border: 0; border-radius: 8px; background: #2563eb; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
.empty { background: #ecfdf3; border: 1px solid #abefc6; color: #067647; border-radius: 12px; padding: 14px 20px; font-weight: 700; }
.done { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e3e8ef; border-radius: 12px; overflow: hidden; font-size: 14px; }
.done th { text-align: left; font-weight: 500; color: #5b6878; background: #f8fafc; padding: 8px 14px; border-bottom: 1px solid #e3e8ef; }
.done td { padding: 8px 14px; border-bottom: 1px solid #eef1f5; font-variant-numeric: tabular-nums; }
.done .r { text-align: right; }
.done td.payer { font-family: Consolas, "MS Gothic", monospace; }
`;
