/*
 * 開発用のデータを作る（すべて架空）
 *   - dev-data/：開発用の kintone（kintone-local）の取引先マスタ（31）と、そのレコード 12,180 件（10/13 に基幹から入れた後、営業が kintone で変えたもの）
 *   - data/torihiki_20261110.csv：今夜の基幹の CSV（12,400 行：新しい取引先 220・基幹で変わった取引先あり）
 *   npm run seed
 */
import fs from 'node:fs';
import { users, customers, TERMS } from './apps.mjs';

fs.rmSync('dev-data', { recursive: true, force: true });
fs.mkdirSync('dev-data/records', { recursive: true });
fs.mkdirSync('data', { recursive: true });

// 決まった乱数（何度作っても同じデータ）
let s = 20261110;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const pad = (n, w = 2) => String(n).padStart(w, '0');

/* ---- 取引先（架空の名前・架空の市の住所） */
const CORE = ['あおぞら', 'あかつき', 'いちょう', 'うみかぜ', 'かがやき', 'きらら', 'こがね', 'さざなみ', 'しらゆき', 'すばる', 'そよかぜ', 'たまゆら',
  'つむぎ', 'ときわ', 'なごみ', 'のぞみ', 'ひだまり', 'はなみずき', 'ふくろう', 'ほたる', 'まほろば', 'みのり', 'むすび', 'めぐみ', 'やまびこ',
  'ゆずりは', 'よつば', 'りんどう', 'わだち', '青嵐', '朝凪', '碧水', '暁光', '柊', '楓林', '翠明', '椿山', '凪浜', '燈火', '若竹'];
const IND = ['商事', '物産', '工業', '電機', '精機', '物流', '運輸', '食品', 'フーズ', '建設', '設備', '工務店', '印刷', '製作所', '化成', '技研',
  'システム', '不動産', '産業', '興産', 'ホーム', 'テクノ', 'サービス', 'トレーディング', 'クリエイト'];
const CITY = ['桜ヶ丘', '若葉台', '緑ヶ浜', '朝霧', '星見', '風見', '白鷺台', '月見野', '花咲', '鈴鳴', '水晶台', '虹ヶ丘', '雲雀野', '銀杏台'];
const TOWN = ['中央', '本町', '栄町', '旭町', '緑町', '港町', '駅前', '新町', '東町', '西町'];
const LIMITS = [300000, 500000, 800000, 1000000, 1200000, 1500000, 2000000, 3000000, 5000000];
const SALES = users.slice(1);
const name = (i) => {
  const b = i % 1000, core = CORE[b % 40], ind = IND[Math.floor(b / 40)], k = (i * 7) % 10;
  const base = k < 5 ? `株式会社${core}${ind}` : k < 9 ? `${core}${ind}株式会社` : `有限会社${core}${ind}`;
  return i < 1000 ? base : `${base} ${CITY[Math.floor(i / 1000)]}支店`;
};
/** 支店はその市に。本社（コードの若い 1,000 社）はどこか */
const address = (i) => `${i >= 1000 ? CITY[Math.floor(i / 1000)] : pick(CITY)}市${pick(TOWN)} ${1 + Math.floor(rnd() * 6)}-${1 + Math.floor(rnd() * 28)}-${1 + Math.floor(rnd() * 20)}`;
const oldDate = () => `2026/${pad(1 + Math.floor(rnd() * 9))}/${pad(1 + Math.floor(rnd() * 28))}`;

const EXISTING = 12180, ALL = 12400;
const rows = [];   // 今夜の基幹
const before = []; // 10/13 に kintone に入れたときの値（基幹で変わる前）
for (let i = 0; i < ALL; i++) {
  const r = {
    取引先コード: `C-${10001 + i}`, 取引先名: name(i), 住所: address(i), 与信限度額: String(pick(LIMITS)), 支払条件: pick(TERMS),
    取引区分: rnd() < 0.04 ? '取引停止' : '取引中', 担当者コード: pick(SALES).code, 更新日: i < EXISTING ? oldDate() : `2026/11/${pad(1 + Math.floor(rnd() * 10))}`,
  };
  before.push({ ...r });
  rows.push(r);
}
// 10/13 のあとに基幹で変わった取引先（移転・与信限度額・支払条件・取引停止）
const changed = new Set();
for (let i = 0; i < EXISTING; i++) if (rnd() < 0.05) changed.add(i);
for (const i of changed) {
  const r = rows[i], k = rnd();
  if (k < 0.35) r.住所 = address(i); // 移転（同じ市の中）
  else if (k < 0.7) r.与信限度額 = String(pick(LIMITS.filter((x) => String(x) !== r.与信限度額)));
  else if (k < 0.9) r.支払条件 = pick(TERMS.filter((x) => x !== r.支払条件));
  else r.取引区分 = r.取引区分 === '取引中' ? '取引停止' : '取引中';
  r.更新日 = `2026/11/${pad(1 + Math.floor(rnd() * 10))}`;
}
// 基幹の画面で、与信限度額を手で入力した取引先（数字だけでない値）
const typed = { 10450: ['1000000', '1,200,000'], 10876: ['2000000', '３，０００，０００'], 11304: ['500000', '800,000円'], 11889: ['1500000', '要確認'] };
for (const [i, [was, now]] of Object.entries(typed)) {
  before[i].与信限度額 = was;
  rows[i].与信限度額 = now;
  rows[i].更新日 = '2026/11/09';
  changed.add(Number(i));
}

/* ---- kintone：10/13 に基幹から入れた値。そのあと営業が kintone で担当営業を変えた取引先がある */
const v = (type, value) => ({ type, value });
const user = (code) => { const u = users.find((x) => x.code === code); return { code: u.code, name: u.name }; };
const admin = { code: 'Administrator', name: 'Administrator' };
const IMPORTED = '2026-10-13T12:30:00Z';
const records = [];
for (let i = 0; i < EXISTING; i++) {
  const b = before[i];
  let tanto = b.担当者コード, memo = '', modifier = admin, updated = IMPORTED;
  if (i === 456 || rnd() < 0.025) {
    const from = user(tanto);
    tanto = i === 456 ? 'takahashi' : pick(SALES.filter((x) => x.code !== tanto)).code;
    const day = i === 456 ? 6 : 1 + Math.floor(rnd() * 9);
    memo = i === 456 ? `11/6 担当交代（${from.name.split(' ')[0]}さんから引き継ぎ）。月末に訪問予定` : `11/${day} 担当交代（${from.name.split(' ')[0]}さんから引き継ぎ）`;
    modifier = user(tanto);
    updated = `2026-11-${pad(day)}T0${1 + Math.floor(rnd() * 8)}:${pad(Math.floor(rnd() * 60))}:00Z`;
  }
  records.push({
    $id: v('__ID__', String(i + 1)), $revision: v('__REVISION__', modifier === admin ? '1' : '2'),
    $meta: { creator: admin, modifier, created: IMPORTED, updated },
    取引先コード: v('SINGLE_LINE_TEXT', b.取引先コード), 取引先名: v('SINGLE_LINE_TEXT', b.取引先名), 取引区分: v('DROP_DOWN', b.取引区分),
    住所: v('SINGLE_LINE_TEXT', b.住所), 与信限度額: v('NUMBER', b.与信限度額), 支払条件: v('DROP_DOWN', b.支払条件),
    担当営業: v('USER_SELECT', [user(tanto)]), 基幹更新日: v('DATE', b.更新日.replaceAll('/', '-')), メモ: v('MULTI_LINE_TEXT', memo),
  });
}
const layout = customers.layout.map((r) => ({ ...r, fields: r.fields.map((c) => ({ ...c, type: customers.fields[c.code].type })) }));
fs.writeFileSync('dev-data/apps.json', JSON.stringify({ users, loginUser: 'Administrator', apps: [{ ...customers, layout, revision: 2, createdAt: '2026-10-13T00:00:00Z' }], plugins: [] }, null, 1));
fs.writeFileSync('dev-data/records/31.json', JSON.stringify(records));

/* ---- 今夜の基幹の CSV（UTF-8・BOM 付き・改行 CRLF） */
const COLS = ['取引先コード', '取引先名', '住所', '与信限度額', '支払条件', '取引区分', '担当者コード', '更新日'];
const cell = (x) => (/[",\r\n]/.test(x) ? `"${x.replaceAll('"', '""')}"` : x);
const csv = [COLS.join(','), ...rows.map((r) => COLS.map((c) => cell(r[c])).join(','))].join('\r\n') + '\r\n';
fs.writeFileSync('data/torihiki_20261110.csv', '﻿' + csv);

console.log(`dev-data/：取引先マスタ（31）のレコード ${records.length.toLocaleString()} 件`);
console.log(`data/torihiki_20261110.csv：${rows.length.toLocaleString()} 行（新しい取引先 ${ALL - EXISTING}・基幹で変わった取引先 ${changed.size}）`);
