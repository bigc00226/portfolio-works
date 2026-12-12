/*
 * 試し用のデータ（案件管理アプリ 1 つ・レコード 3 件）を作ります。
 *   node examples/sample-app.js <data のフォルダー>
 *   node server.js --data <data のフォルダー>
 */
'use strict';
const fs = require('fs');
const path = require('path');
const dir = process.argv[2];
if (!dir) { console.error('usage: node examples/sample-app.js <dir>'); process.exit(1); }
fs.mkdirSync(path.join(dir, 'records'), { recursive: true });

const opts = (...xs) => Object.fromEntries(xs.map((x, i) => [x, { label: x, index: String(i) }]));
const fields = {
  レコード番号: { type: 'RECORD_NUMBER', code: 'レコード番号', label: 'レコード番号' },
  作成者: { type: 'CREATOR', code: '作成者', label: '作成者' },
  作成日時: { type: 'CREATED_TIME', code: '作成日時', label: '作成日時' },
  更新者: { type: 'MODIFIER', code: '更新者', label: '更新者' },
  更新日時: { type: 'UPDATED_TIME', code: '更新日時', label: '更新日時' },
  案件名: { type: 'SINGLE_LINE_TEXT', code: '案件名', label: '案件名', required: true },
  取引先コード: { type: 'SINGLE_LINE_TEXT', code: '取引先コード', label: '取引先コード' },
  取引先名: { type: 'SINGLE_LINE_TEXT', code: '取引先名', label: '取引先名' },
  確度: { type: 'DROP_DOWN', code: '確度', label: '確度', options: opts('A', 'B', 'C') },
  受注予定日: { type: 'DATE', code: '受注予定日', label: '受注予定日' },
  見積明細: { type: 'SUBTABLE', code: '見積明細', label: '見積明細', fields: {
    品名: { type: 'SINGLE_LINE_TEXT', code: '品名', label: '品名' },
    単価: { type: 'NUMBER', code: '単価', label: '単価', digit: true, unit: '円', unitPosition: 'AFTER' },
    数量: { type: 'NUMBER', code: '数量', label: '数量' },
    金額: { type: 'NUMBER', code: '金額', label: '金額', digit: true, unit: '円', unitPosition: 'AFTER' },
  } },
  合計: { type: 'NUMBER', code: '合計', label: '合計', digit: true, unit: '円', unitPosition: 'AFTER' },
  備考: { type: 'MULTI_LINE_TEXT', code: '備考', label: '備考' },
};
const row = (...xs) => ({ type: 'ROW', fields: xs.map(([code, width]) => ({ type: fields[code] ? fields[code].type : 'SPACER', code: fields[code] ? code : undefined, elementId: fields[code] ? undefined : code, size: { width: String(width) } })) });
const layout = [
  row(['案件名', 420], ['確度', 120], ['受注予定日', 160]),
  row(['取引先コード', 160], ['取引先名', 300], ['lookup_note', 200]),
  { type: 'SUBTABLE', code: '見積明細', fields: [['品名', 260], ['単価', 130], ['数量', 90], ['金額', 140]].map(([code, w]) => ({ type: fields.見積明細.fields[code].type, code, size: { width: String(w) } })) },
  row(['合計', 180]),
  row(['備考', 560]),
];
const views = { 一覧: { type: 'LIST', id: '5520', name: '一覧', index: '0', fields: ['レコード番号', '案件名', '取引先名', '確度', '受注予定日', '合計'], filterCond: '', sort: 'レコード番号 desc' } };

const conf = {
  users: [{ id: '1', code: 'tanaka', name: '田中 美咲', password: 'kintone-local', admin: true, email: 'tanaka@example.com' }],
  loginUser: 'tanaka',
  apps: [{ id: '12', code: 'ANKEN', name: '案件管理', icon: 'doc', fields, layout, views, tokens: [{ token: 'SampleToken12xxxxxxxxxxxxxxxxxxxxxxxxxxxx' }], revision: '1', previewRevision: '1', createdAt: '2026-10-01T00:00:00Z', modifiedAt: '2026-10-01T00:00:00Z' }],
  plugins: [],
};
fs.writeFileSync(path.join(dir, 'apps.json'), JSON.stringify(conf, null, 1));

const u = { code: 'tanaka', name: '田中 美咲' };
const at = '2026-10-20T01:00:00Z';
const rec = (id, name, code, cname, kakudo, date, rows) => ({
  $id: { type: '__ID__', value: String(id) }, $revision: { type: '__REVISION__', value: '1' }, $meta: { creator: u, modifier: u, created: at, updated: at },
  案件名: { type: 'SINGLE_LINE_TEXT', value: name }, 取引先コード: { type: 'SINGLE_LINE_TEXT', value: code }, 取引先名: { type: 'SINGLE_LINE_TEXT', value: cname },
  確度: { type: 'DROP_DOWN', value: kakudo }, 受注予定日: { type: 'DATE', value: date },
  見積明細: { type: 'SUBTABLE', value: rows.map(([n, p, q], i) => ({ id: String(id * 100 + i), value: { 品名: { type: 'SINGLE_LINE_TEXT', value: n }, 単価: { type: 'NUMBER', value: String(p) }, 数量: { type: 'NUMBER', value: String(q) }, 金額: { type: 'NUMBER', value: String(p * q) } } })) },
  合計: { type: 'NUMBER', value: String(rows.reduce((s, [, p, q]) => s + p * q, 0)) }, 備考: { type: 'MULTI_LINE_TEXT', value: '' },
});
fs.writeFileSync(path.join(dir, 'records', '12.json'), JSON.stringify([
  rec(1, '店舗什器の入れ替え', 'C-1024', '北町ストア株式会社', 'A', '2026-11-28', [['陳列棚 W900', 48000, 6], ['設置作業', 35000, 1]]),
  rec(2, '倉庫の照明 LED 化', 'C-2051', '港南ロジ株式会社', 'B', '2026-12-15', [['LED 照明', 12800, 40]]),
  rec(3, '事務所レイアウト変更', 'C-0310', '有限会社みどり設計', 'C', '2027-01-20', [['パーティション', 22000, 12], ['配線工事', 80000, 1]]),
]));
console.log(`sample data: ${dir}`);
