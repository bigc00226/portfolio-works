/*
 * 開発用のデータ（すべて架空）：法人注文フォームから届いたメール（Gmail のフィルタで「受注」ラベル付き）と、
 * 見出しだけの受注一覧のシートを data/ に作る。決まった乱数の種から作るので、何度作っても同じ。
 *
 *   npm run seed            2026/11/01〜11/09 のメール
 *   build(dir, { days })    テスト用（tests/helpers.js）
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { zoned, formatDate, writeJson } = require('../tools/gas-local/runtime');

const COMPANIES = [
  ['見本ホテル浦和', '総務部'], ['見本ホテル川越', '客室課'], ['見本歯科クリニック', '受付'], ['見本保育園', '園長室'],
  ['見本商事', '総務部'], ['見本不動産管理', '管理部'], ['見本会計事務所', '事務局'], ['見本カフェ 吉祥寺', '店長'],
  ['見本ゲストハウス', 'フロント'], ['見本スポーツクラブ', '施設課'], ['見本整骨院', '受付'], ['見本学習塾', '教室長'],
];
const PEOPLE = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤'];
const ITEMS = [
  ['KT-1032', '今治タオル フェイスタオル 白'], ['KT-1040', '今治タオル バスタオル 白'], ['ZK-2011', '詰め替え用ハンドソープ 4L'],
  ['ZK-2020', 'ゴミ袋 45L 100枚'], ['SH-3105', '客室用スリッパ 紺'], ['SH-3110', '来客用スリッパ ベージュ'],
  ['KC-4002', '紙コップ 205ml 100個'], ['KC-4010', 'キッチンペーパー 12ロール'], ['ST-5003', 'クリアファイル A4 100枚'],
  ['ST-5011', 'ボールペン 黒 50本'],
];
const HEADER = ['受信日時', '注文番号', '会社名', 'ご担当者', '商品コード', '商品名', '数量', '納品希望日', 'メール ID'];
const SHEET_ID = '1x0Ab-mihon-houjin-juchu-demo-0000000000000';
const JST = 'Asia/Tokyo';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const FW = (s) => s.replace(/\d/g, (d) => String.fromCharCode(0xff10 + Number(d)));

/** 1 日あたりの件数（日曜・祝日は少ない） */
const PER_DAY = { 1: 6, 2: 17, 3: 8, 4: 16, 5: 18, 6: 17, 7: 9, 8: 7, 9: 18 };

function build(dir, o = {}) {
  const r = rng(o.seed || 20261115);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const days = o.days ? Object.keys(PER_DAY).slice(-o.days) : Object.keys(PER_DAY);
  const messages = [];
  for (const d of days.map(Number)) {
    const n = PER_DAY[d];
    const times = Array.from({ length: n }, () => (r() < 0.12 ? Math.floor(r() * 7 * 60) : 8 * 60 + Math.floor(r() * 13 * 60))).sort((a, b) => a - b);
    times.forEach((min, i) => {
      const date = zoned(JST, 2026, 11, d, Math.floor(min / 60), min % 60);
      const [company, dept] = pick(COMPANIES);
      const [code, item] = pick(ITEMS);
      const no = `H-202611${String(d).padStart(2, '0')}-${String(i + 1).padStart(3, '0')}`;
      const q = 2 + Math.floor(r() * 59);
      // お客様がフォームに入れたままの数量（全角の数字・単位付きもある）
      const x = r();
      const qty = x < 0.08 ? FW(String(q)) : x < 0.14 ? `${q}個` : x < 0.17 ? `${FW(String(q))} 箱` : String(q);
      const due = new Date(date.getTime() + (2 + Math.floor(r() * 9)) * 24 * 60 * 60 * 1000);
      const id = Array.from({ length: 16 }, () => '0123456789abcdef'[Math.floor(r() * 16)]).join('');
      messages.push({
        id: '19a' + id.slice(3), threadId: '19a' + id.slice(3), date,
        from: 'みほん生活館 法人注文フォーム <form@example.invalid>', to: 'houjin@example.invalid',
        subject: `【法人注文】${no} ${company}`,
        body: [
          'みほん生活館 法人注文フォームから、次のご注文がありました。', '',
          `注文番号：${no}`, `会社名：${company}`, `ご担当者：${dept} ${pick(PEOPLE)}`, `商品コード：${code}`, `商品名：${item}`,
          `数量：${qty}`, `納品希望日：${formatDate(due, JST, 'yyyy/MM/dd')}`, 'ご連絡事項：（なし）', '',
          'このメールは送信専用です。', '',
        ].join('\n'),
        // 営業の人が Gmail で開いた（既読）メール
        unread: !(r() < 0.16),
        labels: ['受注'],
      });
    });
  }
  fs.mkdirSync(dir, { recursive: true });
  writeJson(path.join(dir, 'mailbox.json'), { labels: ['受注'], messages });
  writeJson(path.join(dir, 'spreadsheet.json'), { id: SHEET_ID, name: '法人の受注一覧', timeZone: JST, sheets: { 受注一覧: [HEADER] } });
  writeJson(path.join(dir, 'properties.json'), { SHEET_ID, ACCOUNT: 'houjin@example.invalid' });
  // トリガーはデータではないので、作り直さない
  if (!fs.existsSync(path.join(dir, 'triggers.json'))) writeJson(path.join(dir, 'triggers.json'), []);
  writeJson(path.join(dir, 'outbox.json'), []);
  return messages;
}

if (require.main === module) {
  const dir = path.join(__dirname, '..', 'data');
  const ms = build(dir);
  const read = ms.filter((m) => !m.unread).length;
  const first = formatDate(ms[0].date, JST, 'yyyy/MM/dd'), last = formatDate(ms[ms.length - 1].date, JST, 'MM/dd');
  console.log(`受注メール ${ms.length} 件（${first}〜${last}・ラベル「受注」、うち既読 ${read} 件）→ data/mailbox.json`);
  console.log('受注一覧（見出しだけ）→ data/spreadsheet.json・SHEET_ID → data/properties.json（スクリプト プロパティ）');
}

module.exports = { build, HEADER, SHEET_ID };
