import type { Live } from './live.ts';
import { LINE, MACHINES } from './machines.ts';
import { series, type Bucket } from './store.ts';
import { LABEL, SENSORS, UNIT, type Alert, type Sensor } from './types.ts';

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hms = (ms: number) => new Date(ms).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' });
const hm = (ms: number) => hms(ms).slice(0, -3);
const nameOf = (id: string) => MACHINES.find((m) => m.id === id)?.name ?? id;
/** 計器の目盛り（センサーごとに固定） */
const RANGE: Record<Sensor, [number, number]> = { vib: [0, 20], temp: [40, 90], cur: [0, 30] };
const DIGITS: Record<Sensor, number> = { vib: 2, temp: 1, cur: 1 };

const CSS = `
*{box-sizing:border-box}body{margin:0;font:14px/1.5 "Segoe UI","Yu Gothic UI",Meiryo,sans-serif;color:#d6e1f0;background:#070b14}
.top{display:flex;align-items:center;gap:24px;height:56px;padding:0 24px;background:#0a1120;border-bottom:1px solid #1d2a40}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:15px}.brand small{font-weight:400;color:#7f93ad;font-size:12px}
.mark{display:grid;place-items:center;width:28px;height:28px;border-radius:7px;background:#0e7490;color:#e0f2fe;font-size:13px}
#clock{margin-left:auto;font:600 20px/1 "Cascadia Mono",Consolas,monospace;color:#7dd3fc;letter-spacing:.04em}
.replay{color:#fbbf24;font-size:12px;border:1px solid #6b5313;border-radius:99px;padding:2px 10px}
#stat{color:#7f93ad;font-size:12.5px;min-width:270px;text-align:right}.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#34d399;margin-right:6px}
main{padding:16px 24px}.grid{display:grid;grid-template-columns:1fr 500px;gap:16px;align-items:stretch}
#cards{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.card{background:#0e1626;border:1px solid #1d2a40;border-radius:10px;padding:12px 14px}
.card.alert{border-color:#f43f5e;box-shadow:0 0 0 1px #f43f5e inset,0 0 18px rgba(244,63,94,.25)}
.card header{display:flex;align-items:center;gap:8px;margin-bottom:6px}.card header b{color:#7dd3fc}.card header a{margin-left:auto;color:#7f93ad;font-size:12px}
.chip{font-size:11.5px;font-weight:700;border-radius:99px;padding:1px 9px;background:#0f3b2e;color:#6ee7b7}.alert .chip{background:#4c0519;color:#fda4af}
.row{display:grid;grid-template-columns:40px 112px 1fr;align-items:center;gap:8px;height:116px;border-top:1px solid #16213a}
.row .lbl{color:#7f93ad;font-size:12.5px}.row b{font:600 28px/1 "Cascadia Mono",Consolas,monospace;font-variant-numeric:tabular-nums}.row small{color:#7f93ad;font-size:11px;margin-left:3px}
.row.hot b{color:#fb7185}.spark{width:100%;height:84px}.spark polyline{fill:none;stroke:#38bdf8;stroke-width:1.6}.row.hot .spark polyline{stroke:#fb7185}
.panel{background:#0e1626;border:1px solid #1d2a40;border-radius:10px;padding:12px 14px}h2{font-size:14px;margin:0 0 8px;color:#c7d6ea}
.al{display:grid;grid-template-columns:70px 1fr auto;gap:8px;padding:7px 4px;border-top:1px solid #16213a;font-size:13px}
.al time{color:#7f93ad;font-family:Consolas,monospace}.al .on{color:#fb7185;font-weight:700}.al .off{color:#6ee7b7}.al .k{color:#fbbf24}
.empty{color:#7f93ad;font-size:13px;padding:8px 4px}.crumbs{font-size:13px;color:#7f93ad;margin-bottom:8px}.crumbs a{color:#7f93ad}
.charts h3{font-size:13px;margin:10px 0 4px;color:#c7d6ea}.chart{display:block;width:100%;height:auto;background:#0b1322;border:1px solid #16213a;border-radius:8px}
.chart .gl{stroke:#16213a}.chart text{fill:#5f738d;font-size:11px;font-family:Consolas,monospace}
.chart .avg{fill:none;stroke:#38bdf8;stroke-width:1.6}.chart .band{fill:rgba(56,189,248,.28);stroke:#38bdf8;stroke-width:.6}
.chart .mk{stroke:#f43f5e;stroke-width:1.5;stroke-dasharray:4 3}.chart .mk-t{fill:#fb7185;font-size:11px}
`;

function layout(title: string, head: string, body: string, script = ''): string {
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}｜設備モニタリング</title><style>${CSS}</style></head>
<body><header class="top"><div class="brand"><span class="mark">◉</span>設備モニタリング<small>サンプル工業 第 2 工場・${esc(LINE.name)}</small></div>${head}</header>
<main>${body}</main>${script}</body></html>`;
}

/** 直近 30 分（15 秒ごとの最大）の小さなグラフ */
function spark(sensor: Sensor, xs: number[]): string {
  const [lo, hi] = RANGE[sensor];
  const pts = xs.map((v, i) => `${(i * 260) / 119},${(44 - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * 42).toFixed(1)}`);
  return `<svg class="spark" viewBox="0 0 260 46" preserveAspectRatio="none"><polyline points="${pts.join(' ')}"/></svg>`;
}

/** WebSocket で 0.5 秒ごとに送る部分（時計・受信・設備・警報） */
export function parts(live: Live, alerts: Alert[]): Record<string, string> {
  const open = alerts.filter((a) => a.end == null);
  const cards = MACHINES.map((m) => {
    const hot = open.filter((a) => a.machine === m.id);
    const rows = SENSORS.map((s) => {
      const { latest, recent } = live.get(m.id, s);
      return `<div class="row${hot.some((a) => a.sensor === s) ? ' hot' : ''}" data-s="${s}"><span class="lbl">${LABEL[s]}</span><span><b>${latest ? latest.value.toFixed(DIGITS[s]) : '—'}</b><small>${UNIT[s]}</small></span>${spark(s, recent)}</div>`;
    });
    return `<section class="card${hot.length ? ' alert' : ''}" data-m="${m.id}"><header><b>${m.id}</b>${esc(m.name)}<span class="chip">${hot.length ? '警報' : '正常'}</span><a href="/machine/${m.id}">詳しく</a></header>${rows.join('')}</section>`;
  });
  const list = alerts.slice(0, 14).map((a) => `<div class="al" data-m="${a.machine}"><time>${hms(a.start)}</time><span><b>${a.machine}</b> ${esc(nameOf(a.machine))} ${LABEL[a.sensor]}・<span class="k">${a.kind === 'drift' ? 'ゆっくりした変化' : '急な変化'}</span> ピーク ${a.peak.toFixed(DIGITS[a.sensor])} ${UNIT[a.sensor]}</span>${a.end == null ? '<span class="on">発生中</span>' : `<span class="off">復旧 ${hm(a.end)}</span>`}</div>`);
  return {
    clock: live.clock ? hms(live.clock) : '--:--:--',
    stat: `<span class="dot"></span>MQTT 受信 ${live.rate().toLocaleString('ja-JP')} 件/秒・計 ${live.received.toLocaleString('ja-JP')} 件`,
    cards: cards.join(''),
    alerts: `<h2>警報（${alerts.length} 件・発生中 ${open.length}）</h2>${list.join('') || '<p class="empty">警報はありません</p>'}`,
  };
}

/** ダッシュボード：開いたあとは WebSocket で部分ごとに書き換える */
export function dashboard(live: Live, alerts: Alert[]): string {
  const p = parts(live, alerts);
  const head = `<span id="clock">${p.clock}</span><span class="replay">シミュレーターの再生</span><span id="stat">${p.stat}</span>`;
  const body = `<div class="grid"><div id="cards">${p.cards}</div><aside class="panel" id="alerts">${p.alerts}</aside></div>`;
  const script = `<script>
const ws = new WebSocket('ws://' + location.host + '/ws');
ws.onmessage = (e) => { for (const [id, html] of Object.entries(JSON.parse(e.data))) { const el = document.getElementById(id); if (el) el.innerHTML = html; } };
ws.onclose = () => { document.getElementById('stat').textContent = '切断されました'; };
</script>`;
  return layout('ダッシュボード', head, body, script);
}

/** 2 時間のグラフ（1 分ごと） */
function chart(sensor: Sensor, b: Bucket[], from: number, to: number, marks: Alert[]): string {
  const W = 1300, H = 186, L = 46, R = 14, T = 10, B = 24;
  const [lo, hi] = RANGE[sensor];
  const x = (t: number) => (L + ((t - from) / (to - from)) * (W - L - R)).toFixed(1);
  const y = (v: number) => (T + (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (H - T - B)).toFixed(1);
  const pts = (k: 'min' | 'avg' | 'max') => b.map((p) => `${x(p.t + 30_000)},${y(p[k])}`);
  const band = [...pts('max'), ...pts('min').reverse()].join(' ');
  const grid: string[] = [];
  for (let t = from; t <= to; t += 15 * 60_000) grid.push(`<line class="gl" x1="${x(t)}" y1="${T}" x2="${x(t)}" y2="${H - B}"/><text x="${x(t)}" y="${H - 7}" text-anchor="middle">${hm(t)}</text>`);
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    grid.push(`<line class="gl" x1="${L}" y1="${y(v)}" x2="${W - R}" y2="${y(v)}"/><text x="${L - 6}" y="${Number(y(v)) + 4}" text-anchor="end">${v}</text>`);
  }
  const mk = marks.filter((a) => a.sensor === sensor).map((a) => `<line class="mk" x1="${x(a.start)}" y1="${T}" x2="${x(a.start)}" y2="${H - B}"/><text class="mk-t" x="${Number(x(a.start)) + 5}" y="${T + 12}">${hm(a.start)}</text>`);
  return `<svg class="chart" data-s="${sensor}" viewBox="0 0 ${W} ${H}">${grid.join('')}<polygon class="band" points="${band}"/><polyline class="avg" points="${pts('avg').join(' ')}"/>${mk.join('')}</svg>`;
}

/** 設備ごと：2 時間の振動・温度・電流と警報 */
export async function machinePage(m: { id: string; name: string }, r: { from: number; to: number }, alerts: Alert[]): Promise<string> {
  const from = Math.floor(r.from / 60_000) * 60_000, to = Math.ceil((r.to + 1) / 60_000) * 60_000;
  const charts = await Promise.all(SENSORS.map(async (s) => `<h3>${LABEL[s]}（${UNIT[s]}）</h3>${chart(s, await series(m.id, s, from, to), from, to, alerts)}`));
  const list = alerts.map((a) => `<div class="al"><time>${hms(a.start)}</time><span>${LABEL[a.sensor]}・<span class="k">${a.kind === 'drift' ? 'ゆっくりした変化' : '急な変化'}</span> ピーク ${a.peak.toFixed(DIGITS[a.sensor])} ${UNIT[a.sensor]}</span>${a.end == null ? '<span class="on">発生中</span>' : `<span class="off">復旧 ${hm(a.end)}</span>`}</div>`);
  const head = `<span id="clock">${hm(from)}〜${hm(to)}</span><span class="replay">記録（1 分ごとに間引いて表示）</span>`;
  const body = `<div class="crumbs"><a href="/">ダッシュボード</a> › ${m.id} ${esc(m.name)}</div>
<div class="grid"><div class="panel charts">${charts.join('')}</div><aside class="panel"><h2>${m.id} ${esc(m.name)} の警報（${alerts.length} 件）</h2>${list.join('') || '<p class="empty">警報はありません</p>'}</aside></div>`;
  return layout(`${m.id} ${m.name}`, head, body);
}

export function notFound(): string {
  return layout('見つかりません', '', '<p>ページが見つかりません。<a href="/">ダッシュボードへ</a></p>');
}
