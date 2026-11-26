import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildGraph, pathTo, shortest } from '../src/graph.ts';
import type { Node, Road } from '../src/types.ts';

const nodes: Node[] = [0, 1, 2, 3].map((id) => ({ id, x: id * 100, y: 0 }));
const road = (id: number, a: number, b: number, length: number, kind: Road['kind'] = 'street', oneway = false): Road => ({ id, a, b, length, kind, oneway, name: null });

test('距離が長くても速い幹線を通る', () => {
  // 0 → 1 → 2 は生活道路 1,200 m（18 km/h で 4.0 分）、0 → 2 は幹線 1,500 m（30 km/h で 3.0 分）
  const g = buildGraph(nodes, [road(1, 0, 1, 600), road(2, 1, 2, 600), road(3, 0, 2, 1500, 'main')]);
  const t = shortest(g, 0);
  assert.equal(t.time[2]!.toFixed(1), '3.0');
  assert.equal(t.dist[2], 1500);
  assert.deepEqual(pathTo(t, 2), [0, 2]);
});

test('一方通行は逆向きに通らない', () => {
  // 0 → 1 は一方通行 400 m。1 から 0 へは 1 → 3 → 0 と回り道（1,000 m）
  const g = buildGraph(nodes, [road(1, 0, 1, 400, 'street', true), road(2, 1, 3, 500), road(3, 3, 0, 500)]);
  assert.deepEqual(pathTo(shortest(g, 0), 1), [0, 1]);
  const back = shortest(g, 1);
  assert.deepEqual(pathTo(back, 0), [1, 3, 0]);
  assert.equal(back.dist[0], 1000);
});
