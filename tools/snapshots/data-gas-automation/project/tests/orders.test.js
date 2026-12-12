const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./helpers');

const body = (qty = '12') => [
  '注文番号：H-20261109-001', '会社名：見本商事', 'ご担当者：総務部 佐藤', '商品コード：KT-1032',
  '商品名：今治タオル フェイスタオル 白', `数量：${qty}`, '納品希望日：2026/11/12',
].join('\n');

test('注文フォームのメールを読める', () => {
  const o = fixture().ctx.parseOrder(body());
  assert.equal(o.no, 'H-20261109-001');
  assert.equal(o.code, 'KT-1032');
  assert.equal(o.qty, 12);
});

test('数量：全角の数字や単位が付いていても読める', () => {
  const { ctx } = fixture();
  for (const [text, n] of [['12', 12], ['１２', 12], ['12個', 12], ['１０ 箱', 10]]) {
    assert.equal(ctx.parseOrder(body(text))?.qty, n, `数量：${text}`);
  }
});

test('取り込みを 2 回しても、同じメールは 2 回入らない', () => {
  const g = fixture();
  g.call('importOrders');
  const n = g.ctx.orderRows_(g.ctx.orderSheet_()).length;
  g.call('importOrders');
  assert.ok(n > 0);
  assert.equal(g.ctx.orderRows_(g.ctx.orderSheet_()).length, n);
});

test('既読のメールも取り込む（営業の人が Gmail で先に開いても漏れない）', () => {
  const g = fixture();
  g.store.mailbox.messages.forEach((m) => { m.unread = false; });
  g.call('importOrders');
  assert.equal(g.ctx.orderRows_(g.ctx.orderSheet_()).length, g.store.mailbox.messages.length);
});
