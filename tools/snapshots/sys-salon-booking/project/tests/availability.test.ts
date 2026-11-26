import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { availableStarts, hhmm, toMinutes as m } from '../lib/availability.ts';

const shift = { start: m('10:00'), end: m('19:00') };
const list = (starts: number[]) => starts.map(hhmm);

describe('availableStarts（空き枠）', () => {
  test('シフトの中で 30 分ごとに枠を出す', () => {
    assert.deepEqual(list(availableStarts({ start: m('10:00'), end: m('12:00') }, [], 30)), ['10:00', '10:30', '11:00', '11:30']);
  });

  test('休憩と重なる枠は出さない', () => {
    const got = list(availableStarts(shift, [{ start: m('13:00'), end: m('14:00') }], 60));
    assert.ok(got.includes('12:00') && got.includes('14:00'));
    assert.ok(!got.includes('12:30') && !got.includes('13:00') && !got.includes('13:30'));
  });

  test('ほかの予約とぴったり隣り合う枠は予約できる', () => {
    const got = list(availableStarts(shift, [{ start: m('15:00'), end: m('16:00') }], 60));
    assert.ok(got.includes('14:00') && got.includes('16:00'));
  });

  test('シフトの終わりを越える枠は出さない', () => {
    const got = list(availableStarts(shift, [], 90));
    assert.equal(got.at(-1), '17:30');
  });
});
