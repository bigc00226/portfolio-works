import type { Pick } from './allocate.ts';
import type { PurchaseOrder } from './purchase-order.ts';
import type { ISODate, Item, Lot, Suggestion, Supplier } from './types.ts';

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const yen = (n: number) => '¥' + n.toLocaleString('ja-JP');
const num = (n: number) => n.toLocaleString('ja-JP');
const WEEK = '日月火水木金土';
export const jaDate = (d: ISODate) => {
  const [y, m, dd] = d.split('-').map(Number);
  return `${y}年${m}月${dd}日（${WEEK[new Date(Date.UTC(y!, m! - 1, dd!)).getUTCDay()]}）`;
};
const md = (d: ISODate) => d.slice(5).replace('-', '/');
/** 今年なら月/日、ほかの年は年から */
const mdy = (d: ISODate, today: ISODate) => (d.slice(0, 4) === today.slice(0, 4) ? md(d) : d.replaceAll('-', '/'));

const CSS = `
*{box-sizing:border-box}body{margin:0;font:14px/1.6 "Segoe UI","Yu Gothic UI",Meiryo,sans-serif;color:#1f2937;background:#f4f6f9}
.top{display:flex;align-items:center;gap:28px;height:56px;padding:0 28px;background:#1f2a3c;color:#fff}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:15px}.brand small{font-weight:400;color:#9aa8bd;font-size:12px;margin-left:4px}
.mark{display:grid;place-items:center;width:28px;height:28px;border-radius:7px;background:#2f9e8f;font-size:14px}
nav{display:flex;gap:4px;height:100%}nav a{display:flex;align-items:center;padding:0 16px;color:#c4cfdd;text-decoration:none;border-bottom:3px solid transparent}
nav a.on{color:#fff;border-bottom-color:#2f9e8f;font-weight:700}.today{margin-left:auto;color:#c4cfdd;font-size:13px}
main{max-width:1500px;margin:0 auto;padding:26px 28px 60px}h1{font-size:22px;margin:0}
.sub{color:#64748b;font-size:13px;margin:4px 0 20px}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:20px}
.card{background:#fff;border:1px solid #e3e8ef;border-radius:10px;padding:14px 18px}.card b{display:block;font-size:22px}.card span{color:#64748b;font-size:12.5px}
.card.warn b{color:#c2410c}
.panel{background:#fff;border:1px solid #e3e8ef;border-radius:10px;overflow:hidden}
table{width:100%;border-collapse:collapse}th{background:#f8fafc;color:#475569;font-size:12.5px;font-weight:600;text-align:left;padding:10px 12px;border-bottom:1px solid #e3e8ef;white-space:nowrap}
td{padding:9px 12px;border-bottom:1px solid #eef1f5;white-space:nowrap}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
tr.item td{background:#fbfcfd;font-weight:600}tr.lot td:first-child{padding-left:34px;color:#64748b}
.tag{display:inline-block;padding:1px 8px;border-radius:99px;font-size:11.5px;font-weight:600}
.t-chill{background:#e0f2fe;color:#0369a1}.t-frozen{background:#ede9fe;color:#6d28d9}.t-dry{background:#fef3c7;color:#a16207}
.ok{background:#dcfce7;color:#15803d}.near{background:#ffedd5;color:#c2410c}.ng{background:#fee2e2;color:#b91c1c}
tr.low td{background:#fff7f7}tr.low td.rop{color:#b91c1c;font-weight:700}
.note{background:#f0f7f6;border:1px solid #cfe7e3;border-radius:10px;padding:10px 16px;margin-bottom:16px;color:#334155;font-size:13px}
.note code{font-family:inherit;background:#fff;border:1px solid #dbe5ec;border-radius:4px;padding:1px 7px;margin:0 4px}
.bar{display:flex;align-items:center;gap:16px;padding:14px 16px;background:#f8fafc;border-top:1px solid #e3e8ef}.bar .sum{margin-left:auto;color:#475569}.bar .sum b{font-size:18px;color:#1f2937;margin-left:8px}
button,.btn{display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 18px;border:0;border-radius:8px;background:#2f9e8f;color:#fff;font:inherit;font-weight:700;text-decoration:none;cursor:pointer}
.btn.line{background:#fff;color:#1f2937;border:1px solid #cbd5e1}
.flash{background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;border-radius:10px;padding:10px 16px;margin-bottom:16px;font-weight:600}
.head{display:flex;align-items:flex-end;gap:16px;margin-bottom:18px}.head .actions{margin-left:auto;display:flex;gap:10px}
dl{display:grid;grid-template-columns:repeat(4,auto);justify-content:start;gap:4px 40px;margin:0 0 18px}dt{color:#64748b;font-size:12.5px}dd{margin:0;font-weight:600}
.total td{font-weight:700;background:#f8fafc}input[type=checkbox]{width:16px;height:16px;accent-color:#2f9e8f}
`;

const STORAGE: Record<Item['storage'], string> = { 冷蔵: 't-chill', 冷凍: 't-frozen', 常温: 't-dry' };

function layout(title: string, active: string, today: ISODate, body: string): string {
  const nav = [['/stock', '在庫'], ['/reorder', '発注提案'], ['/purchase-orders', '発注書']]
    .map(([href, label]) => `<a href="${href}"${href === active ? ' class="on"' : ''}>${label}</a>`).join('');
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}｜在庫・発注管理</title><style>${CSS}</style></head>
<body><header class="top"><div class="brand"><span class="mark">在</span>在庫・発注管理<small>サンプル食材卸 本社倉庫</small></div>
<nav>${nav}</nav><div class="today">${jaDate(today)}</div></header>
<main>${body}</main></body></html>`;
}

/** 在庫一覧（ロット別・出荷順） */
export function stockPage(today: ISODate, delivery: ISODate, items: Item[], lots: Lot[], order: Map<string, Pick[]>, remain: (l: Lot) => number): string {
  const ng = lots.filter((l) => remain(l) < (items.find((i) => i.sku === l.sku)?.minRemainDays ?? 0));
  const value = lots.reduce((a, l) => { const i = items.find((x) => x.sku === l.sku)!; return a + Math.round((l.qty / i.caseQty) * i.caseCost); }, 0);
  const rows = items.map((i) => {
    const mine = lots.filter((l) => l.sku === i.sku);
    const picks = order.get(i.sku) ?? [];
    const usable = picks.reduce((a, p) => a + p.qty, 0);
    const lotRows = mine.map((l) => {
      const r = remain(l);
      const k = picks.findIndex((p) => p.lotNo === l.lotNo);
      const state = k >= 0 ? (r - i.minRemainDays <= 2 ? `<span class="tag near">出荷 ${k + 1} 番目・期限間近</span>` : `<span class="tag ok">出荷 ${k + 1} 番目</span>`) : `<span class="tag ng">出荷不可（残り ${r} 日）</span>`;
      return `<tr class="lot" data-lot="${esc(l.lotNo)}"><td>${esc(l.lotNo)}</td><td></td><td>${mdy(l.mfgDate, today)}</td><td>${mdy(l.bestBefore, today)}</td><td class="n">${r} 日</td><td class="n">${num(l.qty)} ${esc(i.unit)}</td><td>${state}</td></tr>`;
    }).join('');
    return `<tr class="item" data-sku="${esc(i.sku)}"><td>${esc(i.sku)}</td><td>${esc(i.name)} <span class="tag ${STORAGE[i.storage]}">${i.storage}</span></td><td colspan="2" style="font-weight:400;color:#64748b">最低残存 ${i.minRemainDays} 日</td><td></td><td class="n">${num(usable)} ${esc(i.unit)}</td><td style="font-weight:400;color:#64748b">有効在庫</td></tr>${lotRows}`;
  }).join('');
  return layout('在庫', '/stock', today, `
<h1>在庫</h1><p class="sub">${jaDate(delivery)}納品分の出荷順：賞味期限の早いロットから（FEFO）・最低残存日数を満たさないロットは出荷しない</p>
<div class="cards"><div class="card"><span>商品</span><b>${items.length}</b></div><div class="card"><span>ロット</span><b>${lots.length}</b></div>
<div class="card warn"><span>出荷不可のロット</span><b>${ng.length}</b></div><div class="card"><span>在庫金額（税抜）</span><b>${yen(value)}</b></div></div>
<div class="panel"><table><thead><tr><th>SKU / ロット</th><th>品名</th><th>製造日</th><th>賞味期限</th><th class="n">残り</th><th class="n">数量</th><th>出荷</th></tr></thead><tbody>${rows}</tbody></table></div>`);
}

export type ReorderRow = { item: Item; supplier: Supplier; s: Suggestion; onOrder: number; arrival: ISODate };

/** 発注提案 */
export function reorderPage(today: ISODate, days: number, rows: ReorderRow[]): string {
  const total = rows.reduce((a, r) => a + r.s.cases * r.item.caseCost, 0);
  const body = rows.map(({ item, supplier, s, onOrder, arrival }) => {
    const low = s.cases > 0;
    return `<tr${low ? ' class="low"' : ''} data-sku="${esc(item.sku)}"><td><input type="checkbox" name="sku" value="${esc(item.sku)}"${low ? ' checked' : ' disabled'}></td>
<td>${esc(item.sku)}</td><td>${esc(item.name)} <span class="tag ${STORAGE[item.storage]}">${item.storage}</span></td><td>${esc(supplier.name)}</td>
<td class="n">${num(s.usable)} ${esc(item.unit)}</td><td class="n">${s.mean.toFixed(1)}</td><td class="n">${num(s.safety)}</td><td class="n rop">${num(s.reorderPoint)}</td>
<td class="n">${onOrder ? `${onOrder} ケース` : '—'}</td><td class="n qty">${low ? `<b>${num(s.cases)}</b> ケース` : '—'}</td><td class="n amt">${low ? yen(s.cases * item.caseCost) : '—'}</td><td>${low ? `${md(arrival)}（${supplier.leadDays} 営業日）` : ''}</td></tr>`;
  }).join('');
  return layout('発注提案', '/reorder', today, `
<h1>発注提案</h1><p class="sub">${jaDate(today)}時点・直近 8 週の出荷実績（${days} 営業日）から</p>
<div class="note">安全在庫 <code>1.65 × 標準偏差 × √リードタイム</code>　発注点 <code>平均 × リードタイム + 安全在庫</code>　発注数 <code>発注点 + 5 営業日分 − (有効在庫 + 発注残)</code> をケース単位に切り上げ</div>
<form method="post" action="/purchase-orders"><div class="panel"><table><thead><tr><th></th><th>SKU</th><th>品名</th><th>仕入先</th><th class="n">有効在庫</th><th class="n">平均出荷／日</th><th class="n">安全在庫</th><th class="n">発注点</th><th class="n">発注残</th><th class="n">提案</th><th class="n">金額（税抜）</th><th>納品予定</th></tr></thead>
<tbody>${body}</tbody></table>
<div class="bar"><button type="submit">選択した商品で発注書を作成</button><span class="sum">発注金額（税抜）<b>${yen(total)}</b></span></div></div></form>`);
}

/** 発注書の一覧 */
export function purchaseOrdersPage(today: ISODate, pos: (PurchaseOrder & { status: string })[], created: string[]): string {
  const rows = pos.map((p) => `<tr data-po="${esc(p.poNo)}"><td><a href="/purchase-orders/${esc(p.poNo)}">${esc(p.poNo)}</a></td><td>${esc(p.supplier.name)}</td><td>${md(p.orderDate)}</td><td>${md(p.arrivalDate)}</td>
<td class="n">${p.lines.length} 品目</td><td class="n">${yen(p.total)}</td><td><span class="tag ok">${esc(p.status)}</span></td><td><a class="btn line" href="/purchase-orders/${esc(p.poNo)}.pdf">PDF</a></td></tr>`).join('');
  return layout('発注書', '/purchase-orders', today, `
<h1>発注書</h1><p class="sub">仕入先ごとに 1 枚・金額は税込（軽減税率 8%）</p>
${created.length ? `<div class="flash">発注書を ${created.length} 件作成しました：${created.map(esc).join('、')}</div>` : ''}
<div class="panel"><table><thead><tr><th>発注番号</th><th>仕入先</th><th>発注日</th><th>納品予定</th><th class="n">明細</th><th class="n">金額（税込）</th><th>状態</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`);
}

/** 発注書 */
export function purchaseOrderPage(today: ISODate, po: PurchaseOrder & { status: string }): string {
  const rows = po.lines.map((l) => `<tr><td>${l.lineNo}</td><td>${esc(l.sku)}</td><td>${esc(l.name)}</td><td class="n">${l.caseQty}${esc(l.unit)}</td><td class="n">${l.cases} ケース</td><td class="n">${yen(l.caseCost)}</td><td class="n">${yen(l.amount)}</td></tr>`).join('');
  return layout(po.poNo, '/purchase-orders', today, `
<div class="head"><div><h1>${esc(po.poNo)}</h1><p class="sub" style="margin-bottom:0">${esc(po.supplier.name)}（${esc(po.supplier.id)}）</p></div>
<div class="actions"><a class="btn line" href="/purchase-orders">一覧へ</a><a class="btn" href="/purchase-orders/${esc(po.poNo)}.pdf">PDF を開く</a></div></div>
<dl><dt>発注日</dt><dt>納品予定日</dt><dt>リードタイム</dt><dt>状態</dt><dd>${jaDate(po.orderDate)}</dd><dd>${jaDate(po.arrivalDate)}</dd><dd>${po.supplier.leadDays} 営業日</dd><dd>${esc(po.status)}</dd></dl>
<div class="panel"><table><thead><tr><th>No</th><th>商品コード</th><th>品名</th><th class="n">入数</th><th class="n">数量</th><th class="n">単価（税抜）</th><th class="n">金額（税抜）</th></tr></thead>
<tbody>${rows}<tr class="total"><td colspan="6">小計</td><td class="n">${yen(po.subtotal)}</td></tr><tr class="total"><td colspan="6">消費税（8%・軽減税率対象）</td><td class="n">${yen(po.tax)}</td></tr><tr class="total"><td colspan="6">合計</td><td class="n">${yen(po.total)}</td></tr></tbody></table></div>`);
}

export const notFoundPage = (today: ISODate) => layout('見つかりません', '', today, '<h1>ページが見つかりません</h1>');
