// 運行管理の画面：地図（SVG・タイルなし）・車両・入場と退場・敷地ごとの滞在。/ws/live で届いたものを反映する
const W = 1100, H = 610;
const B = { w: 139.8990, e: 139.9250, s: 34.0465, n: 34.0585 }; // 表示する範囲（経度・緯度）
const x = (lng) => ((lng - B.w) / (B.e - B.w)) * W;
const y = (lat) => ((B.n - lat) / (B.n - B.s)) * H;
const svg = document.getElementById('map');
const NS = 'http://www.w3.org/2000/svg';
const vehicles = new Map(); // device → { ts, lat, lng, via, site }
const time = (ts) => new Date(ts).toLocaleTimeString('ja-JP', { hour12: false, timeZone: 'Asia/Tokyo' });
const dur = (ms) => { const s = Math.round(Math.abs(ms) / 1000); return `${ms < 0 ? '−' : ''}${Math.floor(s / 60)} 分 ${String(s % 60).padStart(2, '0')} 秒`; };
const el = (tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; };

function drawBase(fences) {
  svg.innerHTML = '';
  svg.append(el('rect', { x: 0, y: 0, width: W, height: H, class: 'sea' }));
  svg.append(el('path', { class: 'land', d: `M0 ${y(34.0465)} L0 ${y(34.0585)} L${x(139.925)} ${y(34.0585)} L${x(139.925)} ${y(34.0574)} L${x(139.9195)} ${y(34.0574)} L${x(139.9195)} ${y(34.0536)} L${x(139.925)} ${y(34.0536)} L${x(139.925)} ${y(34.0465)} Z` }));
  const roads = [[[139.9020, 34.0516], [139.9085, 34.0540], [139.91275, 34.0565], [139.9218, 34.0555]], [[139.9085, 34.0540], [139.9157, 34.0492], [139.9180, 34.0485]], [[139.9020, 34.0516], [139.9180, 34.0485], [139.9218, 34.0550]]];
  for (const r of roads) svg.append(el('polyline', { class: 'road', points: r.map(([a, b]) => `${x(a)},${y(b)}`).join(' ') }));
  for (const f of fences) {
    svg.append(el('polygon', { class: 'fence', 'data-site': f.id, points: f.ring.map(([a, b]) => `${x(a)},${y(b)}`).join(' ') }));
    const cx = f.ring.slice(0, -1).reduce((s, p) => s + p[0], 0) / (f.ring.length - 1), cy = Math.max(...f.ring.map((p) => p[1]));
    svg.append(el('text', { class: 'fname', x: x(cx), y: y(cy) - 8 }, f.name));
  }
  svg.append(el('g', { id: 'cars' }));
}

function drawCars() {
  const g = document.getElementById('cars');
  g.innerHTML = '';
  for (const [d, v] of [...vehicles].sort()) {
    const cls = v.site ? 'in' : v.via === 'batch' ? 'old' : 'move';
    g.append(el('circle', { class: `car ${cls}`, cx: x(v.lng), cy: y(v.lat), r: 9, 'data-device': d }));
    g.append(el('text', { class: 'clabel', x: x(v.lng) + 12, y: y(v.lat) + 5 }, d));
  }
  const tb = document.querySelector('#vehicles tbody');
  tb.innerHTML = [...vehicles].sort().map(([d, v]) => `<tr data-device="${d}"><td><b>${d}</b></td><td>${v.site ? `<span class="pill in">${v.site}</span>` : '<span class="pill move">移動中</span>'}</td><td>${time(v.ts)}</td><td>${v.via === 'batch' ? 'まとめて（HTTP）' : '1 件ずつ（WebSocket）'}</td></tr>`).join('');
  const last = Math.max(0, ...[...vehicles.values()].map((v) => v.ts));
  if (last) document.getElementById('clock').textContent = `端末の時刻 ${time(last)}`;
}

function addEvent(e, prepend = true) {
  const li = document.createElement('li');
  li.className = e.kind;
  li.dataset.device = e.device;
  const neg = e.dwell != null && e.dwell < 0;
  li.innerHTML = `<span class="t">${time(e.ts)}</span><b>${e.device}</b><span class="k">${e.kind === 'enter' ? '入場' : '退場'}</span><span class="s">${e.site}</span>${e.dwell != null ? `<span class="d${neg ? ' neg' : ''}">滞在 ${dur(e.dwell)}</span>` : ''}`;
  const ol = document.getElementById('events');
  if (prepend) ol.prepend(li); else ol.append(li);
  while (ol.children.length > 12) ol.lastChild.remove();
}

function drawDwell(rows) {
  document.querySelector('#dwell tbody').innerHTML = rows.map((r) => `<tr><td>${r.site}</td><td class="num">${r.visits}</td><td class="num">${r.visits ? dur(r.total * 1000) : '—'}</td><td class="num${r.min < 0 ? ' neg' : ''}">${r.visits ? dur(r.min * 1000) : '—'}</td></tr>`).join('');
}

async function start() {
  const st = await (await fetch('/api/state')).json();
  drawBase(st.fences);
  for (const v of st.vehicles) vehicles.set(v.device, { ...v, site: null });
  for (const e of [...st.events].reverse()) { addEvent(e); const v = vehicles.get(e.device); if (v) v.site = e.kind === 'enter' ? e.site : null; }
  drawDwell(st.dwell);
  drawCars();
  const ws = new WebSocket(`ws://${location.host}/ws/live`);
  ws.onopen = () => { document.getElementById('conn').textContent = '● 受信中'; document.getElementById('conn').className = 'conn on'; };
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.type === 'pos') { const v = vehicles.get(msg.device) || { site: null }; vehicles.set(msg.device, { ...v, ...msg, site: v.site }); }
    if (msg.type === 'event') { addEvent(msg); const v = vehicles.get(msg.device); if (v) v.site = msg.kind === 'enter' ? msg.site : null; }
    if (msg.type === 'dwell') drawDwell(msg.rows);
    drawCars();
  };
}
start();
