import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from '../src/ingest.ts';

test('トピックと本文から測定値に', () => {
  assert.deepEqual(parse('plant/seikei/M03/temp', '{"ts":"2026-11-12T17:00:01+09:00","v":62.4}'), {
    machine: 'M03', sensor: 'temp', ts: Date.parse('2026-11-12T17:00:01+09:00'), value: 62.4,
  });
});

test('形の違うものは捨てる', () => {
  assert.equal(parse('plant/seikei/M03/humidity', '{"ts":"2026-11-12T17:00:01+09:00","v":1}'), null);
  assert.equal(parse('plant/seikei/M03/temp', 'not json'), null);
  assert.equal(parse('plant/seikei/M03/temp', '{"ts":"きのう","v":1}'), null);
  assert.equal(parse('plant/seikei/M03/temp', '{"ts":"2026-11-12T17:00:01+09:00","v":"62.4"}'), null);
});
