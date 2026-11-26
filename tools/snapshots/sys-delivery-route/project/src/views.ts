import { pathTo } from './graph.ts';
import type { Plan, Plans, RoutePlan } from './plan.ts';
import { hm } from './time.ts';
import type { ISODate, MapData, Problem } from './types.ts';

/** 1 日分の画面のもと（server.ts の build） */
export interface Built extends Plans {
  today: ISODate;
  map: MapData;
  p: Problem;
}

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const WEEK = '日月火水木金土';
const jaDate = (d: ISODate) =>
  `${Number(d.slice(0, 4))}年${Number(d.slice(5, 7))}月${Number(d.slice(8))}日（${WEEK[new Date(`${d}T00:00Z`).getUTCDay()]}）`;
const km = (m: number) => `${(m / 1000).toFixed(1)} km`;
const COLORS = ['#2f6fdf', '#f08c00', '#2b9a66', '#8e44ad', '#d6336c'];
const colorOf = (b: Built, vehicleId: string) => COLORS[b.p.vehicles.findIndex((v) => v.id === vehicleId) % COLORS.length]!;

const CSS = `
*{box-sizing:border-box}body{margin:0;font:14px/1.6 "Segoe UI","Yu Gothic UI",Meiryo,sans-serif;color:#1f2937;background:#f1f3f6}
.top{display:flex;align-items:center;gap:28px;height:56px;padding:0 24px;background:#1f2d3d;color:#fff}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:15px}.brand small{font-weight:400;color:#9fb0c3;font-size:12px;margin-left:4px}
.mark{display:grid;place-items:center;width:28px;height:28px;border-radius:7px;background:#f08c00;font-size:14px}
nav{display:flex;height:100%}nav a{display:flex;align-items:center;padding:0 16px;color:#c3cfdc;text-decoration:none;border-bottom:3px solid transparent}
nav a.on{color:#fff;border-bottom-color:#f08c00;font-weight:700}.today{margin-left:auto;color:#c3cfdc;font-size:13px}
main{padding:14px 24px 20px}h1{font-size:20px;margin:0}.sub{color:#64748b;font-size:13px}
.head{display:flex;align-items:center;gap:16px;height:58px;margin-bottom:12px}
.seg{margin-left:auto;display:flex;background:#e2e8f0;border-radius:9px;padding:3px}.seg a{padding:7px 16px;border-radius:7px;color:#475569;text-decoration:none;font-weight:600}
.seg a.on{background:#fff;color:#1f2937;box-shadow:0 1px 3px rgba(15,23,42,.15)}
.grid{display:grid;grid-template-columns:1fr 660px;gap:18px;align-items:start}
.panel{background:#fff;border:1px solid #e1e7ef;border-radius:10px}.map{padding:8px}.side{padding:16px 18px}
svg{display:block;width:100%;height:auto;border-radius:6px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px}
.card{border:1px solid #e1e7ef;border-radius:9px;padding:8px 12px}.card span{color:#64748b;font-size:12.5px}.card b{display:block;font-size:21px;line-height:1.35}
.card small{color:#94a3b8;font-size:12px}.card.ng b{color:#c62828}.card.ok b{color:#1b7a3d}
h2{font-size:14px;margin:0 0 8px}
.veh{display:grid;grid-template-columns:14px 64px 1fr 120px;align-items:center;gap:10px;padding:9px 10px;border-radius:8px;color:inherit;text-decoration:none;border:1px solid transparent}
a.veh:hover{background:#f8fafc;border-color:#e1e7ef}.veh i{width:14px;height:14px;border-radius:4px}.veh b{font-size:14px}
.veh .meta{color:#475569;font-size:13px}.veh .num{text-align:right;font-variant-numeric:tabular-nums;font-size:13px}
.bar{height:6px;border-radius:3px;background:#edf1f6;margin-top:4px;overflow:hidden}.bar u{display:block;height:100%;border-radius:3px}
.late{color:#c62828;font-weight:700}
h2.sec{margin-top:16px}.note{color:#475569;font-size:13px;margin:0}.steps td{padding:5px 8px;font-size:13px}.steps td:first-child{color:#64748b;width:170px}
.key{display:flex;gap:18px;color:#64748b;font-size:12.5px;margin-top:14px;padding-top:12px;border-top:1px solid #eef1f5}
.key span{display:flex;align-items:center;gap:6px}.key svg{width:18px;height:18px}
.crumbs{font-size:13px;color:#64748b}.crumbs a{color:#64748b}
table{width:100%;border-collapse:collapse;font-size:13px}th{color:#64748b;font-weight:600;text-align:left;padding:6px 8px;border-bottom:1px solid #e1e7ef;white-space:nowrap}
td{padding:5px 8px;border-bottom:1px solid #f0f2f5;white-space:nowrap}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
tr.late td{background:#fff5f5}.no{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;color:#fff;font-size:12px;font-weight:700}
.win{display:inline-block;padding:0 7px;border-radius:5px;background:#eef2f7;color:#475569;font-size:12px}
.land{fill:#f4f1e8}.river{fill:#b8d9f2}.park{fill:#d5eacb}.station{fill:#e5e7eb;stroke:#9ca3af;stroke-width:8}
.rail{fill:none;stroke:#6b7280;stroke-width:24}.rail-dash{fill:none;stroke:#fff;stroke-width:12;stroke-dasharray:60 60}
.casing{stroke:#d3d8df;stroke-linecap:round}.casing.street{stroke-width:50}.casing.main{stroke:#e3c36a;stroke-width:84}
.road{stroke:#fff;stroke-linecap:round}.road.street{stroke-width:36}.road.main{stroke:#fde9a6;stroke-width:66}
.oneway{fill:#7b8794}
.leg{fill:none;stroke-width:24;stroke-linejoin:round;stroke-linecap:round;opacity:.88}.leg.dim{opacity:.13}
.stop circle{stroke:#fff;stroke-width:12}.stop.dim{opacity:.22}.stop .ring{fill:none;stroke:#dc2626;stroke-width:18}
.stop text{fill:#fff;font-size:58px;font-weight:700;text-anchor:middle;dominant-baseline:central}
.depot rect{fill:#1f2d3d}.depot text{fill:#fff;font-size:84px;font-weight:700;text-anchor:middle;dominant-baseline:central}
.label{font-size:80px;font-weight:600;fill:#6b7280;text-anchor:middle}.label.river{fill:#3b7fc0}.label.road{fill:#a07a14;font-size:70px}
`;

function layout(title: string, today: ISODate, body: string): string {
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}｜配車計画</title><style>${CSS}</style></head>
<body><header class="top"><div class="brand"><span class="mark">配</span>配車計画<small>サンプル配送センター（ネットスーパー夕方便）</small></div>
<nav><a href="/plan" class="on">配送ルート</a></nav><div class="today">${jaDate(today)}</div></header>
<main>${body}</main></body></html>`;
}

/** 地図（SVG・1 単位 = 1 m）：道路網・一方通行の向き・車ごとのルート・届け先 */
function mapSvg(b: Built, routes: RoutePlan[], o: { focus?: string } = {}): string {
  const pos = new Map(b.map.nodes.map((n) => [n.id, n]));
  const xy = (id: number) => `${pos.get(id)!.x},${pos.get(id)!.y}`;
  const pts = (ps: [number, number][]) => ps.map(([x, y]) => `${x},${y}`).join(' ');
  const out: string[] = ['<rect class="land" width="4800" height="3150"/>'];
  for (const f of b.map.features) {
    if (f.kind === 'rail') out.push(`<polyline class="rail" points="${pts(f.points)}"/><polyline class="rail-dash" points="${pts(f.points)}"/>`);
    else out.push(`<polygon class="${f.kind}" points="${pts(f.points)}"/>`);
  }
  for (const cls of ['casing', 'road']) {
    for (const r of b.map.roads) {
      const a = pos.get(r.a)!, c = pos.get(r.b)!;
      const data = cls === 'road' ? ` data-road="${r.id}" data-a="${r.a}" data-b="${r.b}"${r.oneway ? ' data-oneway=""' : ''}` : '';
      out.push(`<line class="${cls} ${r.kind}"${data} x1="${a.x}" y1="${a.y}" x2="${c.x}" y2="${c.y}"/>`);
    }
  }
  for (const r of b.map.roads.filter((x) => x.oneway)) {
    const a = pos.get(r.a)!, c = pos.get(r.b)!;
    const deg = (Math.atan2(c.y - a.y, c.x - a.x) * 180) / Math.PI;
    out.push(`<path class="oneway" d="M-30,-22 L30,0 L-30,22 Z" transform="translate(${(a.x + c.x) / 2},${(a.y + c.y) / 2}) rotate(${deg.toFixed(0)})"/>`);
  }
  out.push('<text class="label road" x="3020" y="1745">中央通り</text>', '<text class="label road" x="3010" y="2640" transform="rotate(-90 3010 2640)">駅前通り</text>');
  out.push('<text class="label river" x="1235" y="2760" transform="rotate(-90 1235 2760)">サンプル川</text>', '<text class="label" x="2000" y="2425">中央公園</text>', '<text class="label" x="3600" y="320">サンプル駅</text>');
  // ルート：区間ごと（センター → 1 件目 → … → センター）に、最短経路で通る地点を結ぶ
  for (const r of routes) {
    const dim = o.focus && o.focus !== r.vehicle.id ? ' dim' : '';
    const idx = [0, ...r.stops.map((s) => s.idx), 0];
    for (let k = 1; k < idx.length; k++) {
      const path = pathTo(b.m.trees[idx[k - 1]!]!, b.m.nodes[idx[k]!]!);
      out.push(`<polyline class="leg${dim}" data-v="${r.vehicle.id}" data-nodes="${path.join(' ')}" points="${path.map(xy).join(' ')}" style="stroke:${colorOf(b, r.vehicle.id)}"/>`);
    }
  }
  for (const r of routes) {
    const dim = o.focus && o.focus !== r.vehicle.id ? ' dim' : '';
    r.visits.forEach((v, k) => {
      const n = pos.get(v.order.node)!;
      const num = o.focus === r.vehicle.id ? `<text x="${n.x}" y="${n.y + 4}">${k + 1}</text>` : '';
      out.push(`<g class="stop${dim}${v.late ? ' late' : ''}" data-order="${v.order.id}" data-v="${r.vehicle.id}">${v.late ? `<circle class="ring" cx="${n.x}" cy="${n.y}" r="80"/>` : ''}<circle cx="${n.x}" cy="${n.y}" r="${num ? 54 : 40}" style="fill:${colorOf(b, r.vehicle.id)}"/>${num}</g>`);
    });
  }
  const d = pos.get(b.p.depot.node)!;
  out.push(`<g class="depot"><rect x="${d.x - 70}" y="${d.y - 70}" width="140" height="140" rx="24"/><text x="${d.x}" y="${d.y + 4}">C</text></g>`);
  return `<svg viewBox="0 0 4800 3150" role="img" aria-label="配送ルートの地図">${out.join('')}</svg>`;
}

const KEY = `<div class="key"><span><svg viewBox="0 0 18 18"><rect x="2" y="2" width="14" height="14" rx="3" fill="#1f2d3d"/></svg>センター</span>
<span><svg viewBox="0 0 18 18"><path d="M3,4 L15,9 L3,14 Z" fill="#7b8794"/></svg>一方通行の向き</span>
<span><svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" fill="none" stroke="#dc2626" stroke-width="2.5"/></svg>時間指定に遅れる届け先</span></div>`;

function cards(x: Plan, b: Built, base?: Plan): string {
  const cmp = (v: string) => (base ? `<small>今の配車 ${v}</small>` : '<small>&nbsp;</small>');
  const cap = x.routes.reduce((a, r) => a + r.vehicle.capacity, 0);
  const overloaded = x.routes.filter((r) => r.load > r.vehicle.capacity).length;
  return `<div class="cards">
<div class="card"><span>使う車</span><b>${x.vehicles} 台</b>${cmp(`${base?.vehicles} 台`)}</div>
<div class="card"><span>走行距離</span><b>${km(x.distance)}</b>${cmp(base ? km(base.distance) : '')}</div>
<div class="card"><span>走行時間</span><b>${hm(x.drive)}</b>${cmp(base ? hm(base.drive) : '')}</div>
<div class="card ${x.lateStops ? 'ng' : 'ok'}"><span>時間指定に遅れる</span><b>${x.lateStops} 件</b>${cmp(`${base?.lateStops} 件`)}</div>
<div class="card"><span>積載率（使う車）</span><b>${Math.round((x.load / cap) * 100)}%</b>${overloaded ? `<small class="late">積み切れない車 ${overloaded} 台</small>` : `<small>コンテナ ${x.load} / ${cap}</small>`}</div>
<div class="card"><span>最後に戻る</span><b>${hm(x.finish)}</b><small>計算 ${(b.ms / 1000).toFixed(2)} 秒</small></div>
</div>`;
}

const MANUAL_NOTE = '<p class="note">町ごとに担当の車が決まっていて、時間指定の早い順、同じ指定の中は近い順に回る（積める量・戻る時刻は見ていない）</p>';
const steps = (b: Built) => `<table class="steps"><tbody>
<tr><td>距離・時間の表</td><td>${b.m.nodes.length} 地点 × ${b.m.nodes.length}（ダイクストラ法）</td></tr>
<tr><td>初期解（挿入法）</td><td>${b.initial.vehicles} 台・${km(b.initial.distance)}・走行 ${hm(b.initial.drive)}</td></tr>
<tr><td>改善（2-opt・移動）</td><td>${b.improved.vehicles} 台・${km(b.improved.distance)}・走行 ${hm(b.improved.drive)}</td></tr></tbody></table>`;

/** 配送ルート（今の配車 / 自動の配車） */
export function planPage(b: Built, mode: 'auto' | 'manual'): string {
  const x = mode === 'manual' ? b.manual : b.improved;
  const q = `day=${b.p.day}`;
  const list = x.routes.map((r) => {
    const late = r.visits.filter((v) => v.late > 0).length;
    const over = r.load > r.vehicle.capacity;
    const inner = `<i style="background:${colorOf(b, r.vehicle.id)}"></i><b>${esc(r.vehicle.name)}</b>
<div class="meta">${mode === 'manual' ? `${r.vehicle.areas.join('・')}・` : ''}${r.stops.length} 件・${hm(r.depart)} 発 → ${hm(r.back)} 戻り${late ? `・<span class="late">遅れ ${late} 件</span>` : ''}${over ? `・<span class="late">積み切れない</span>` : ''}
<div class="bar"><u style="width:${Math.min(100, Math.round((r.load / r.vehicle.capacity) * 100))}%;background:${over ? '#dc2626' : colorOf(b, r.vehicle.id)}"></u></div></div>
<div class="num">${km(r.distance)}<br>${over ? '<span class="late">' : ''}コンテナ ${r.load}/${r.vehicle.capacity}${over ? '</span>' : ''}</div>`;
    return mode === 'auto' ? `<a class="veh" data-v="${r.vehicle.id}" href="/plan/${r.vehicle.id}?${q}">${inner}</a>` : `<div class="veh" data-v="${r.vehicle.id}">${inner}</div>`;
  });
  const body = `<div class="head"><div><h1>${jaDate(b.p.day)} 夕方便</h1>
<div class="sub">16:00〜21:00・注文 ${b.p.orders.length} 件（コンテナ ${b.p.orders.reduce((a, o) => a + o.containers, 0)} 個）・軽バン ${b.p.vehicles.length} 台（各 ${b.p.vehicles[0]!.capacity} 個）</div></div>
<div class="seg"><a href="/plan?${q}&amp;mode=manual"${mode === 'manual' ? ' class="on"' : ''}>今の配車（町ごと・手作業）</a><a href="/plan?${q}"${mode === 'auto' ? ' class="on"' : ''}>自動の配車</a></div></div>
<div class="grid"><section class="panel map">${mapSvg(b, x.routes)}</section>
<aside class="panel side">${cards(x, b, mode === 'auto' ? b.manual : undefined)}
<h2>${mode === 'manual' ? '車ごとの担当（町ごと）' : '車ごとのルート'}</h2>${list.join('')}
${x.unassigned.length ? `<p class="late">入らなかった注文 ${x.unassigned.length} 件</p>` : ''}
<h2 class="sec">${mode === 'manual' ? '今の配車の決め方' : '計算の内訳'}</h2>${mode === 'manual' ? MANUAL_NOTE : steps(b)}${KEY}</aside></div>`;
  return layout(mode === 'manual' ? '今の配車' : '配送ルート', b.today, body);
}

/** 1 台のルート：地図と届ける順番 */
export function vehiclePage(b: Built, r: RoutePlan): string {
  const color = colorOf(b, r.vehicle.id);
  const rows = r.visits.map((v, k) => `<tr data-order="${v.order.id}"${v.late ? ' class="late"' : ''}>
<td><span class="no" style="background:${color}">${k + 1}</span></td><td>${esc(v.order.address)}</td>
<td><span class="win">${hm(v.order.from)}〜${hm(v.order.to)}</span></td><td class="n">${hm(v.arrive)}</td>
<td class="n">${v.wait >= 0.5 ? `${Math.round(v.wait)} 分` : '—'}</td><td class="n">${v.late ? `<span class="late">${v.late} 分</span>` : '—'}</td><td class="n">${v.order.containers}</td></tr>`);
  const body = `<div class="head"><div><div class="crumbs"><a href="/plan?day=${b.p.day}">配送ルート</a> › ${esc(r.vehicle.name)}</div>
<h1>${esc(r.vehicle.name)} — ${jaDate(b.p.day)} 夕方便</h1></div></div>
<div class="grid"><section class="panel map">${mapSvg(b, b.improved.routes, { focus: r.vehicle.id })}</section>
<aside class="panel side"><div class="cards">
<div class="card"><span>届け先</span><b>${r.stops.length} 件</b></div>
<div class="card"><span>コンテナ</span><b>${r.load} / ${r.vehicle.capacity}</b></div>
<div class="card"><span>走行距離</span><b>${km(r.distance)}</b></div></div>
<p class="sub">${hm(r.depart)} センター発 → ${hm(r.back)} 戻り（走行 ${hm(r.drive)}）</p>
<table><thead><tr><th>順</th><th>届け先</th><th>時間指定</th><th class="n">着</th><th class="n">待ち</th><th class="n">遅れ</th><th class="n">個</th></tr></thead>
<tbody>${rows.join('')}</tbody></table></aside></div>`;
  return layout(r.vehicle.name, b.today, body);
}

export function notFoundPage(today: ISODate): string {
  return layout('見つかりません', today, '<h1>ページが見つかりません</h1><p><a href="/plan">配送ルートへ</a></p>');
}
