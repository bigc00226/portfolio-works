const test = require('node:test');
const assert = require('node:assert/strict');
const { addBusinessDays, closedDays } = require('../js/eigyobi.js');

test('土日は数えない：金曜に受付 → 月・火・水', () => {
  assert.equal(addBusinessDays('2026-11-13', 3), '2026-11-18');
});

test('月をまたぐ', () => {
  assert.equal(addBusinessDays('2026-11-30', 5), '2026-12-07');
});

test('祝日は数えない：勤労感謝の日（11/23）', () => {
  assert.equal(addBusinessDays('2026-11-20', 1), '2026-11-24');
});

test('祝日は数えない：元日', () => {
  assert.equal(addBusinessDays('2026-12-31', 1), '2027-01-04');
});

test('会社の休業日は数えない：年末年始（12/29〜1/3）', () => {
  const closed = closedDays('2026-12-29〜2027-01-03');
  assert.equal(closed.size, 6);
  assert.deepEqual(closedDays('2026-12-29～2027-01-03'), closed); // Windows の IME の ～
  assert.equal(addBusinessDays('2026-12-25', 3, closed), '2027-01-05');
});
