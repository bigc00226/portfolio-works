/*
 * 開発用の kintone（kintone-local）のアプリ。フィールドコードは本番の「修繕依頼」アプリと同じにしてある。
 *   41 修繕依頼（店舗から総務への依頼）
 */
const opts = (...xs) => Object.fromEntries(xs.map((x, i) => [x, { label: x, index: String(i) }]));
const SYSTEM = {
  レコード番号: { type: 'RECORD_NUMBER', label: 'レコード番号' },
  作成者: { type: 'CREATOR', label: '作成者' },
  作成日時: { type: 'CREATED_TIME', label: '作成日時' },
  更新者: { type: 'MODIFIER', label: '更新者' },
  更新日時: { type: 'UPDATED_TIME', label: '更新日時' },
};
const withCodes = (fields) => Object.fromEntries(Object.entries(fields).map(([code, f]) => [code, { code, ...f }]));
const row = (...cells) => ({ type: 'ROW', fields: cells.map(([code, width]) => ({ type: 'FIELD', code, size: { width: String(width) } })) });

export const users = [
  { id: '1', code: 'Administrator', name: 'Administrator', password: 'dev-only-pass', admin: true },
  { id: '2', code: 'nishida', name: '西田 由紀', password: 'dev-only-pass' },
  { id: '3', code: 'kubo', name: '久保 健一', password: 'dev-only-pass' },
  { id: '4', code: 'hara', name: '原 美咲', password: 'dev-only-pass' },
  { id: '5', code: 'ogawa', name: '小川 大地', password: 'dev-only-pass' },
];

export const repairs = {
  id: '41', code: 'SHUZEN', name: '修繕依頼', icon: 'doc',
  fields: withCodes({
    ...SYSTEM,
    件名: { type: 'SINGLE_LINE_TEXT', label: '件名', required: true },
    店舗: { type: 'DROP_DOWN', label: '店舗', options: opts('本店', '駅前店', '港北店', '緑ヶ丘店', '川沿い店'), required: true },
    場所: { type: 'SINGLE_LINE_TEXT', label: '場所' },
    内容: { type: 'MULTI_LINE_TEXT', label: '内容' },
    受付日: { type: 'DATE', label: '受付日', defaultNowValue: true, required: true },
    緊急度: { type: 'DROP_DOWN', label: '緊急度', options: opts('高', '中', '低'), defaultValue: '中', required: true },
    対応期限: { type: 'DATE', label: '対応期限' },
    依頼先: { type: 'SINGLE_LINE_TEXT', label: '依頼先' },
    状況: { type: 'DROP_DOWN', label: '状況', options: opts('受付', '手配済み', '完了'), defaultValue: '受付' },
    完了日: { type: 'DATE', label: '完了日' },
  }),
  layout: [
    row(['件名', 420], ['緊急度', 110], ['状況', 130]),
    row(['店舗', 150], ['場所', 300]),
    row(['内容', 580]),
    row(['受付日', 160], ['対応期限', 160], ['完了日', 160]),
    row(['依頼先', 300]),
  ],
  views: { 一覧: { type: 'LIST', id: '6101', name: '一覧', index: '0', fields: ['レコード番号', '件名', '店舗', '緊急度', '受付日', '対応期限', '状況'], filterCond: '', sort: 'レコード番号 desc' } },
};
