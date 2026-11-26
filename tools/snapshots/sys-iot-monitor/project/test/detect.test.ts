import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Detector } from '../src/detect.ts';
import type { Alert, Sensor } from '../src/types.ts';

const T0 = Date.parse('2026-11-12T17:00:00+09:00');
/** 1 秒ごとの値を流して、出てきた警報（発生・復旧）を順に */
function run(values: number[], sensor: Sensor = 'vib'): Alert[] {
  const d = new Detector();
  return values.flatMap((value, i) => d.push({ machine: 'M01', sensor, ts: T0 + i * 1000, value }).map((a) => ({ ...a })));
}
/** 決まったゆらぎ（±0.3） */
const wave = (n: number, base: number) => Array.from({ length: n }, (_, i) => base + 0.3 * Math.sin(i * 1.7));

test('一瞬のスパイクで警報（最初の 120 件は学ぶだけ）', () => {
  const v = wave(400, 2.5);
  v[300] = 18;
  const [a] = run(v);
  assert.equal(a?.start, T0 + 300_000);
  assert.equal(a?.peak, 18);
});

test('上がったり下がったりしても警報は 1 件（ヒステリシス・クールダウン）', () => {
  const v = wave(1500, 15);
  for (let t = 300; t < 1200; t += 20) v[t] = v[t + 1] = v[t + 2] = 18.5; // 20 秒ごとに 3 秒だけ上がる
  const starts = run(v, 'cur').filter((a) => a.end === null);
  assert.equal(starts.length, 1);
});

test('ゆっくりした温度上昇も警報（正常時の基準 +8℃）', () => {
  const v = wave(4000, 60).map((x, i) => x + Math.max(0, i - 600) * 0.004); // 10 分後から 1 秒 0.004℃
  const [a] = run(v, 'temp');
  assert.equal(a?.kind, 'drift');
  assert.ok(a!.start >= T0 + 2_500_000 && a!.start <= T0 + 2_700_000);
});
