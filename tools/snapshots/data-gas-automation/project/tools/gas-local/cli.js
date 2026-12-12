#!/usr/bin/env node
/*
 * ローカルの実行環境（runtime.js）のコマンド（開発用）。
 *
 *   npm run gas -- <関数名>                 src/ の関数を 1 回実行し、実行ログと送ったメールを出す
 *   npm run triggers                        トリガーと次の実行（日本時間）
 *   npm run sheet -- <シート名> [--where 列=値] [--tail 行数]
 *   npm run mail -- <注文番号>              メールボックスのメールを 1 通出す
 */
'use strict';
const path = require('path');
const gas = require('./runtime');

const ROOT = path.resolve(__dirname, '../..');
const JST = 'Asia/Tokyo';
const C = { dim: '\x1b[2m', red: '\x1b[31m', yellow: '\x1b[33m', green: '\x1b[32m', bold: '\x1b[1m', off: '\x1b[0m' };
const width = (s) => [...String(s)].reduce((n, ch) => n + (/[^\x00-\x7f｡-ﾟ]/.test(ch) ? 2 : 1), 0);
const pad = (s, n) => String(s) + ' '.repeat(Math.max(0, n - width(s)));
const padL = (s, n) => ' '.repeat(Math.max(0, n - width(s))) + String(s);
const jst = (d, p = 'yyyy/MM/dd HH:mm') => gas.formatDate(d, JST, p);

function printLog(g, from) {
  for (const e of g.log.slice(from)) {
    const col = e.level === 'エラー' ? C.red : e.level === '警告' ? C.yellow : e.level === 'お知らせ' ? C.dim : '';
    console.log(`${pad(jst(e.at, 'H:mm:ss'), 8)}  ${col}${pad(e.level, 8)}${C.off}  ${e.text}`);
  }
}

function run(fn) {
  const g = gas.load({ root: ROOT });
  const sent = g.store.outbox.length;
  let failed = false;
  try { g.call(fn); } catch (e) { failed = true; }
  printLog(g, 0);
  g.save();
  const mails = g.store.outbox.slice(sent);
  if (mails.length) {
    console.log('');
    console.log(`${C.dim}送ったメール（ローカルの送信箱 data/outbox.json）${C.off}`);
    for (const m of mails) {
      console.log(`  宛先：${m.to}`);
      console.log(`  件名：${C.bold}${m.subject}${C.off}`);
      m.body.split('\n').forEach((l) => console.log('  ' + l));
    }
  }
  process.exitCode = failed ? 1 : 0;
}

function triggers() {
  const g = gas.load({ root: ROOT });
  const now = g.clock();
  console.log(`スクリプトのタイムゾーン：${g.tz}`);
  if (!g.store.triggers.length) { console.log('トリガーはありません'); return; }
  const rows = g.store.triggers.map((t) => {
    const n = gas.nextRun(t, now);
    const what = t.every.minutes ? `${t.every.minutes} 分おき` : t.every.hours ? `${t.every.hours} 時間おき` : `毎日 ${t.atHour} 時〜${t.atHour + 1} 時（${t.tz}）`;
    const next = n.to ? `${jst(n.from, 'M/d H:mm')}〜${jst(n.to, 'H:mm')}` : jst(n.from, 'M/d H:mm');
    return [t.fn, what, next];
  });
  const w = [0, 1].map((i) => Math.max(...rows.map((r) => width(r[i]))));
  console.log(`${pad('関数', w[0])}  ${pad('時間主導型', w[1])}  次の実行（日本時間）`);
  rows.forEach((r) => console.log(`${pad(r[0], w[0])}  ${pad(r[1], w[1])}  ${r[2]}`));
}

function sheet(name, args) {
  const g = gas.load({ root: ROOT });
  const grid = g.store.spreadsheet.sheets[name];
  if (!grid) { console.error(`シート「${name}」がありません`); process.exitCode = 1; return; }
  const opt = {};
  for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i];
  const head = grid[0];
  const show = (v) => (v instanceof Date ? (jst(v, 'H:mm') === '0:00' || jst(v, 'HH:mm') === '00:00' ? jst(v, 'yyyy/MM/dd') : jst(v)) : String(v));
  let rows = grid.slice(1).map((r, i) => [i + 2, ...head.map((_, j) => (r[j] == null ? '' : r[j]))]);
  const total = rows.length;
  if (opt.where) {
    const [k, v] = opt.where.split('=');
    const j = head.indexOf(k);
    if (j < 0) { console.error(`列「${k}」がありません`); process.exitCode = 1; return; }
    rows = rows.filter((r) => show(r[j + 1]) === v);
  }
  const shown = opt.tail ? rows.slice(-Number(opt.tail)) : rows;
  const cols = ['行', ...head];
  const cells = shown.map((r) => r.map(show));
  const w = cols.map((c, j) => Math.max(width(c), ...cells.map((r) => width(r[j]))));
  const num = (j) => j === 0 || shown.every((r) => typeof r[j] === 'number');
  console.log(C.bold + cols.map((c, j) => (num(j) ? padL(c, w[j]) : pad(c, w[j]))).join('  ') + C.off);
  cells.forEach((r) => console.log(r.map((v, j) => (num(j) ? padL(v, w[j]) : pad(v, w[j]))).join('  ')));
  console.log(`${C.dim}${name}：${total} 行${opt.where ? `のうち ${opt.where} は ${rows.length} 行` : ''}${C.off}`);
}

function mail(key) {
  const g = gas.load({ root: ROOT });
  const m = g.store.mailbox.messages.find((x) => x.body.includes(key) || x.subject.includes(key));
  if (!m) { console.error(`「${key}」のメールはありません`); process.exitCode = 1; return; }
  console.log(`受信日時：${jst(m.date)}`);
  console.log(`差出人：${m.from}`);
  console.log(`件名：${m.subject}`);
  console.log(`ラベル：${m.labels.join('・')}${m.unread ? '' : '（既読）'}`);
  console.log(C.dim + '─'.repeat(40) + C.off);
  m.body.replace(/\n+$/, '').split('\n').forEach((l) => console.log(l));
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'triggers') triggers();
else if (cmd === 'sheet') sheet(rest[0], rest.slice(1));
else if (cmd === 'mail') mail(rest[0]);
else if (cmd) run(cmd);
else console.log('使い方：npm run gas -- <関数名> ／ npm run triggers ／ npm run sheet -- <シート名> ／ npm run mail -- <注文番号>');
