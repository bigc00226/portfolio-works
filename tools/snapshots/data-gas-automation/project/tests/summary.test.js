const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./helpers');

test('朝 7 時台（日本時間）のまとめは、前日の注文', () => {
  const g = fixture({ now: '2026-11-10T07:10:00+09:00' });
  g.call('importOrders');
  g.call('sendMorningSummary');
  assert.match(g.store.outbox[0].subject, /^【受注】2026\/11\/09 の法人注文/);
});
