// Makes the fictional data of the video (not part of the project shown in the video): a fictional Western-style diner
// 「洋食 そよかぜ軒」, two years of its POS daily item counts (2024-11-13 … 2026-11-12), the weather (fictional: generated,
// with a forecast for 11/13 … 11/26) and the shopping street's events (fictional), plus recipes and today's stock.
// The counts come from a seeded random model with weekday, Japanese public holidays (@holiday-jp/holiday_jp), weather,
// events, payday, season and trend effects, and Poisson noise. Closed: Wednesdays, 12/30–1/3, 8/13–8/16.
//   node video/make-data.mjs
import fs from 'node:fs';
import holiday_jp from '@holiday-jp/holiday_jp';

let s = 20261113;
const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const poisson = (l) => { if (l > 40) return Math.max(0, Math.round(l + Math.sqrt(l) * gauss())); let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= rnd(); } while (p > L); return k - 1; };
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
const isHol = (d) => holiday_jp.isHoliday(d);
const closed = (d) => { const md = ymd(d).slice(5); return d.getDay() === 3 || md >= '12-30' || md <= '01-03' || (md >= '08-13' && md <= '08-16'); };
const payday = (d) => { const day = d.getDate(), w = d.getDay(); return (day === 25 && w !== 0 && w !== 6) || (w === 5 && (day === 23 || day === 24)); };
const nthWeekday = (d, w, n) => d.getDay() === w && Math.ceil(d.getDate() / 7) === n;

const ITEMS = [
  { name: 'ハンバーグ定食', base: 33, kind: 'family' },
  { name: 'オムライス', base: 26, kind: 'family' },
  { name: '唐揚げ定食', base: 23, kind: 'both' },
  { name: 'ビーフカレー', base: 19, kind: 'both', cold: true },
  { name: '日替わりランチ', base: 31, kind: 'business' },
];
const DOW = {   // 日 月 火 水 木 金 土
  family: [1.35, 0.8, 0.85, 0, 0.9, 1.05, 1.45],
  both: [1.15, 0.9, 0.9, 0, 0.95, 1.1, 1.25],
  business: [0.35, 1.0, 1.0, 0, 1.0, 1.05, 0.5],
};
const HOLIDAY = { family: 1.42, both: 1.2, business: 0.38 };   // a holiday (not on a Sunday) instead of the weekday effect

const START = new Date(2024, 10, 13), LAST = new Date(2026, 10, 12), FUTURE = new Date(2026, 10, 26);
const concerts = new Set();
const weather = [], events = [], pos = [];
for (let d = new Date(START); d <= FUTURE; d.setDate(d.getDate() + 1)) {
  const key = ymd(d), doy = (d - new Date(d.getFullYear(), 0, 0)) / 864e5;
  // weather (fictional): a seasonal temperature, more rain in June–July and September
  const temp = Math.round((16.5 + 10.5 * Math.sin((2 * Math.PI * (doy - 110)) / 365) + 2.6 * gauss()) * 10) / 10;
  const pRain = 0.27 + (doy > 155 && doy < 205 ? 0.2 : 0) + (doy > 245 && doy < 280 ? 0.1 : 0);
  const rain = rnd() < pRain ? Math.round(-Math.log(rnd() + 1e-9) * 9 * 10) / 10 : 0;
  const sky = rain >= 1 ? '雨' : rnd() < 0.35 ? '曇' : '晴';
  weather.push([key, sky, temp, rain, d > LAST ? '予報' : '実績']);
  // events of the shopping street (fictional)
  let ev = '';
  if (nthWeekday(d, 0, 3)) ev = '駅前マルシェ';
  if (d.getMonth() === 7 && (nthWeekday(d, 6, 1) || (d.getDay() === 0 && Math.ceil((d.getDate() - 1) / 7) === 1 && d.getDate() > 1))) ev = '商店街の夏祭り';
  if (d.getMonth() === 9 && (nthWeekday(d, 6, 3) || (d.getDay() === 0 && nthWeekday(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1), 6, 3)))) ev = '秋の商店街フェア';
  if (!ev && d.getDay() === 6 && rnd() < 0.12) { ev = '市民ホールのコンサート'; concerts.add(key); }
  if (ev) events.push([key, ev]);
  if (d > LAST || closed(d)) continue;
  // the day's counts
  const hol = isHol(d) && d.getDay() !== 0;
  const tomorrow = new Date(d); tomorrow.setDate(d.getDate() + 1);
  const eveOfHoliday = isHol(tomorrow) && !isHol(d) && d.getDay() >= 1 && d.getDay() <= 5;
  const years = (d - START) / (365 * 864e5);
  const season = (1 + 0.05 * Math.sin((2 * Math.PI * (doy - 80)) / 365)) * (d.getMonth() === 11 ? 1.06 : 1);
  for (const it of ITEMS) {
    let l = it.base * (hol ? HOLIDAY[it.kind] : DOW[it.kind][d.getDay()]) * season * (1 + 0.035 * years);
    if (eveOfHoliday) l *= 1.08;
    if (rain >= 10) l *= 0.72; else if (rain >= 1) l *= 0.86;
    if (it.cold) l *= Math.min(1.25, Math.max(0.85, 1 + 0.02 * (15 - temp)));
    if (ev) l *= ev === '市民ホールのコンサート' ? 1.18 : it.kind === 'business' ? 1.15 : 1.32;
    if (payday(d)) l *= it.kind === 'business' ? 1.12 : 1.05;
    pos.push([key, WEEK[d.getDay()], it.name, poisson(l)]);
  }
}
const csv = (head, rows) => [head.join(','), ...rows.map((r) => r.join(','))].join('\n') + '\n';
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/pos-daily.csv', csv(['日付', '曜日', '品目', '数量'], pos));
fs.writeFileSync('data/weather.csv', csv(['日付', '天気', '最高気温', '降水量', '種別'], weather));
fs.writeFileSync('data/events.csv', csv(['日付', 'イベント'], events));
console.log('pos rows', pos.length, 'days', pos.length / ITEMS.length, 'weather', weather.length, 'events', events.length);
console.log('last week:', pos.slice(-ITEMS.length * 6).filter((r, i) => i % ITEMS.length === 0).map((r) => r[0] + r[1]).join(' '));
console.log('future weather:', weather.filter((w) => w[4] === '予報').map((w) => `${w[0].slice(5)} ${w[1]} ${w[2]}℃ ${w[3]}mm`).join(' / '));
console.log('future events:', events.filter((e) => e[0] > '2026-11-12').map((e) => e.join(' ')).join(' / '));
