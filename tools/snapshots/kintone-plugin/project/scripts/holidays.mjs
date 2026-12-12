/*
 * 内閣府「国民の祝日について」の CSV（Shift_JIS）→ js/holidays.js
 *   https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv を data/ に保存してから npm run holidays
 *   （毎年 2 月ごろ、翌年の祝日が足される）
 */
import fs from 'node:fs';

const FROM = 2025; // これより前の年は使わない
const csv = new TextDecoder('shift_jis').decode(
  fs.readFileSync('data/syukujitsu.csv'),
);

const holidays = {};
for (const line of csv.split(/\r?\n/).slice(1)) {
  const [date, name] = line.split(',');
  if (!date) continue;
  const [y, m, d] = date.split('/'); // 2026/1/1（ゼロで埋めていない）
  if (Number(y) < FROM) continue;
  holidays[`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`] = name;
}

const keys = Object.keys(holidays);
fs.writeFileSync(
  'js/holidays.js',
  `/* npm run holidays で作るファイル（内閣府「国民の祝日」の CSV から）。手で直さない */
(function (root, HOLIDAYS) {
  if (typeof module === 'object' && module.exports) module.exports = HOLIDAYS;
  else root.HOLIDAYS = HOLIDAYS;
})(this, ${JSON.stringify(holidays, null, 2)});
`,
);
console.log(`js/holidays.js：${keys.length} 日（${keys[0]}〜${keys.at(-1)}）`);
