/** テスト用：data/test/ に小さなメールボックスとシートを作り、ローカルの実行環境に読み込む（テストのファイルは並んで動くので、1 回ごとに別のフォルダー） */
const fs = require('fs');
const path = require('path');
const gas = require('../tools/gas-local/runtime');
const { build } = require('../devtools/make_mailbox');

const ROOT = path.join(__dirname, '..');
let n = 0;

function fixture(o = {}) {
  const dir = path.join(ROOT, 'data', 'test', `${process.pid}-${++n}`);
  fs.rmSync(dir, { recursive: true, force: true });
  build(dir, { days: 2, ...o });
  return gas.load({ root: ROOT, data: dir, now: o.now || '2026-11-10T07:10:00+09:00' });
}

module.exports = { fixture };
