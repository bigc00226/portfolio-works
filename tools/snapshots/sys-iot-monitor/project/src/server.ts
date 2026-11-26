import { Aedes } from 'aedes';
import { createServer, type ServerResponse } from 'node:http';
import { createServer as createTcpServer } from 'node:net';
import { WebSocketServer } from 'ws';
import { Detector } from './detect.ts';
import { parse } from './ingest.ts';
import { Live } from './live.ts';
import { MACHINES } from './machines.ts';
import * as store from './store.ts';
import { LABEL, UNIT, type Alert } from './types.ts';
import * as view from './views.ts';

const PORT = Number(process.env.PORT ?? 4630);
const MQTT_PORT = Number(process.env.MQTT_PORT ?? 4631);

let detector = new Detector();
const live = new Live();
/** この再生の警報（新しい順） */
const alerts: (Alert & { id?: number })[] = [];
const hm = (ms: number) => new Date(ms).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' });
const nameOf = (id: string) => MACHINES.find((m) => m.id === id)?.name ?? id;

/** 警報の発生・復旧：ログ・DB・画面 */
async function onAlert(a: Alert & { id?: number }) {
  const what = `${a.machine} ${nameOf(a.machine)} ${LABEL[a.sensor]}`;
  if (a.end == null) {
    console.log(`\x1b[31m[警報]\x1b[39m ${hm(a.start)} ${what} ${a.kind === 'drift' ? 'ゆっくりした変化' : '急な変化'} ${a.peak.toFixed(1)} ${UNIT[a.sensor]}`);
    alerts.unshift(a);
  } else {
    console.log(`\x1b[32m[復旧]\x1b[39m ${hm(a.end)} ${what}（${Math.round((a.end - a.start) / 1000)} 秒）`);
  }
  await store.saveAlert(a);
}

/* ---------------------------------------------------------------- MQTT ブローカー（設備のゲートウェイ・シミュレーターが送ってくる） */
const broker = await Aedes.createBroker();
broker.on('publish', async (packet, client) => {
  if (!client) return; // ブローカー自身のメッセージ
  if (packet.topic === 'plant/_sim/start') {
    // シミュレーターの再生を始めるとき：その時間帯をまっさらに
    const { from, to } = JSON.parse(String(packet.payload)) as { from: string; to: string };
    await store.clear(Date.parse(from), Date.parse(to));
    detector = new Detector();
    live.reset();
    alerts.length = 0;
    console.log(`[再生] ${hm(Date.parse(from))}〜${hm(Date.parse(to))} のデータを消して受信を始める`);
    return;
  }
  const r = parse(packet.topic, packet.payload);
  if (!r) return;
  store.save(r);
  live.push(r);
  for (const a of detector.push(r)) await onAlert(a);
});
createTcpServer((socket) => broker.handle(socket)).listen(MQTT_PORT, () => console.log(`MQTT ブローカー  mqtt://localhost:${MQTT_PORT}`));

/* ---------------------------------------------------------------- 画面（node:http）と、0.5 秒ごとの更新（WebSocket） */
const send = (res: ServerResponse, status: number, body: string) => {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' });
  res.end(body);
};
const http = createServer(async (req, res) => {
  const t0 = performance.now();
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  try {
    if (url.pathname === '/') {
      send(res, 200, view.dashboard(live, alerts));
    } else if (url.pathname.startsWith('/machine/')) {
      const m = MACHINES.find((x) => x.id === url.pathname.slice('/machine/'.length));
      const range = await store.range();
      if (m && range) send(res, 200, await view.machinePage(m, range, await store.alerts(m.id)));
      else send(res, 404, view.notFound());
    } else {
      send(res, 404, view.notFound());
    }
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, 'Internal Server Error');
  } finally {
    console.log(`${req.method} ${url.pathname} ${res.statusCode} ${(performance.now() - t0).toFixed(0)}ms`);
  }
});
const wss = new WebSocketServer({ server: http, path: '/ws' });
setInterval(() => {
  if (wss.clients.size === 0) return;
  const msg = JSON.stringify(view.parts(live, alerts));
  for (const c of wss.clients) c.send(msg);
}, 500);
http.listen(PORT, () => console.log(`設備モニタリング  http://localhost:${PORT}`));
