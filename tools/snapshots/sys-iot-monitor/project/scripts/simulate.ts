// 設備センサーのシミュレーター（実機の代わり。値はすべて作りもの）
// 6 台 × 振動・温度・電流を、1 秒ごとの値として MQTT ブローカーへ送る。17:00〜19:00 の 2 時間を --speed 倍で再生する
// 入れてある異常：M03 ベアリングの温度上昇（17:20〜）・M05 振動の一瞬のスパイク（17:42）・M06 電流の断続的な上昇（18:05〜18:20）
import { connectAsync } from 'mqtt';
import { setTimeout as sleep } from 'node:timers/promises';
import { LINE, MACHINES } from '../src/machines.ts';
import { SENSORS, type Sensor } from '../src/types.ts';

const arg = (name: string) => process.argv[process.argv.indexOf(name) + 1];
const SPEED = Number(process.argv.includes('--speed') ? arg('--speed') : 120);
const PORT = Number(process.env.MQTT_PORT ?? 4631);
const at = (hms: string) => Date.parse(`2026-11-12T${hms}+09:00`);
const FROM = at('17:00:00'), TO = at('19:00:00');
const iso = (ms: number) => new Date(ms + 9 * 3600_000).toISOString().slice(0, 19) + '+09:00';
const hm = (ms: number) => iso(ms).slice(11, 16);

/* 決まった乱数（何度流しても同じ値） */
let seed = 20261112;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** ±3σ に収まるゆらぎ（一様乱数 3 つの和） */
const noise = (sd: number) => (rand() + rand() + rand() - 1.5) * 2 * sd;

/** 正常時の値（設備ごとに少しずつ違う）とゆらぎ */
const NORMAL: Record<Sensor, [base: number, step: number, sd: number]> = { vib: [2.4, 0.15, 0.22], temp: [58, 1.2, 0.35], cur: [14, 0.8, 0.3] };

function value(i: number, id: string, s: Sensor, t: number): number {
  const [base, step, sd] = NORMAL[s];
  let v = base + i * step + noise(sd);
  if (id === 'M03' && s === 'temp' && t >= at('17:20:00')) v += ((t - at('17:20:00')) / 60_000) * 0.16; // ベアリングの温度上昇（1 分 0.16℃）
  if (id === 'M05' && s === 'vib' && t >= at('17:42:10') && t < at('17:42:12')) v += 15; // 一瞬の振動（2 秒）
  if (id === 'M06' && s === 'cur' && t >= at('18:05:00') && t < at('18:20:00') && ((t - at('18:05:00')) / 1000) % 20 < 3) v += 3.5; // 20 秒ごとに 3 秒
  return Math.round(v * 100) / 100;
}

const client = await connectAsync(`mqtt://localhost:${PORT}`, { clientId: 'simulator' });
console.log(`シミュレーター（値は作りもの）  ${MACHINES.length} 台 × 振動・温度・電流 × 1 秒ごと → mqtt://localhost:${PORT}`);
console.log(`再生 ${hm(FROM)}〜${hm(TO)} を ${SPEED} 倍速で`);
await client.publishAsync('plant/_sim/start', JSON.stringify({ from: iso(FROM), to: iso(TO) }));
await sleep(1000);
const t0 = performance.now();
let sent = 0;
for (let t = FROM; t < TO; t += 1000) {
  const wait = t0 + (t - FROM) / SPEED - performance.now();
  if (wait > 1) await sleep(wait);
  for (const [i, m] of MACHINES.entries()) {
    for (const s of SENSORS) {
      client.publish(`plant/${LINE.id}/${m.id}/${s}`, JSON.stringify({ ts: iso(t), v: value(i, m.id, s, t) }));
      sent++;
    }
  }
  if (t > FROM && (t - FROM) % 600_000 === 0) console.log(`${hm(t)}  送信 ${sent.toLocaleString('ja-JP')} 件`);
}
console.log(`${hm(TO)}  送信 ${sent.toLocaleString('ja-JP')} 件  完了（${((performance.now() - t0) / 1000).toFixed(1)} 秒）`);
await client.endAsync();
