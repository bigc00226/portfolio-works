/*
 * 開発用の kintone（kintone-local）のアプリ。フィールドコードは本番のアプリと同じにしてある。
 *   11 取引先マスタ   12 案件管理（見積明細つき）
 */
const opts = (...xs) => Object.fromEntries(xs.map((x, i) => [x, { label: x, index: String(i) }]));
const SYSTEM = {
  レコード番号: { type: 'RECORD_NUMBER', label: 'レコード番号' },
  作成者: { type: 'CREATOR', label: '作成者' },
  作成日時: { type: 'CREATED_TIME', label: '作成日時' },
  更新者: { type: 'MODIFIER', label: '更新者' },
  更新日時: { type: 'UPDATED_TIME', label: '更新日時' },
};
const withCodes = (fields) => Object.fromEntries(Object.entries(fields).map(([code, f]) => [code, { code, ...f, ...(f.fields ? { fields: withCodes(f.fields) } : {}) }]));
const row = (...cells) => ({ type: 'ROW', fields: cells.map(([code, width]) => ({ type: 'FIELD', code, size: { width: String(width) } })) });

export const users = [
  { id: '1', code: 'Administrator', name: 'Administrator', password: 'dev-only-pass', admin: true },
  { id: '2', code: 'sasaki', name: '佐々木 香織', password: 'dev-only-pass' },
  { id: '3', code: 'mori', name: '森 拓也', password: 'dev-only-pass' },
  { id: '4', code: 'takahashi', name: '高橋 遥', password: 'dev-only-pass' },
];

export const customers = {
  id: '11', code: 'TORIHIKI', name: '取引先マスタ', icon: 'building',
  fields: withCodes({
    ...SYSTEM,
    取引先コード: { type: 'SINGLE_LINE_TEXT', label: '取引先コード', required: true, unique: true },
    取引先名: { type: 'SINGLE_LINE_TEXT', label: '取引先名', required: true },
    支払条件: { type: 'DROP_DOWN', label: '支払条件', options: opts('月末締め翌月末払い', '20日締め翌月10日払い', '前払い') },
  }),
  layout: [row(['取引先コード', 160], ['取引先名', 320], ['支払条件', 220])],
  views: { 一覧: { type: 'LIST', id: '5501', name: '一覧', index: '0', fields: ['取引先コード', '取引先名', '支払条件'], filterCond: '', sort: '取引先コード asc' } },
};

export const deals = {
  id: '12', code: 'ANKEN', name: '案件管理', icon: 'doc',
  fields: withCodes({
    ...SYSTEM,
    案件名: { type: 'SINGLE_LINE_TEXT', label: '案件名', required: true },
    取引先コード: { type: 'SINGLE_LINE_TEXT', label: '取引先コード' },
    取引先名: { type: 'SINGLE_LINE_TEXT', label: '取引先名' },
    支払条件: { type: 'SINGLE_LINE_TEXT', label: '支払条件' },
    担当者: { type: 'USER_SELECT', label: '担当者' },
    確度: { type: 'DROP_DOWN', label: '確度', options: opts('A', 'B', 'C') },
    受注予定日: { type: 'DATE', label: '受注予定日' },
    見積明細: {
      type: 'SUBTABLE', label: '見積明細',
      fields: {
        品名: { type: 'SINGLE_LINE_TEXT', label: '品名' },
        単価: { type: 'NUMBER', label: '単価', digit: true, unit: '円', unitPosition: 'AFTER' },
        数量: { type: 'NUMBER', label: '数量' },
        税率: { type: 'DROP_DOWN', label: '税率', options: opts('10%', '8%'), defaultValue: '10%' },
        金額: { type: 'NUMBER', label: '金額', digit: true, unit: '円', unitPosition: 'AFTER' },
      },
    },
    小計: { type: 'NUMBER', label: '小計', digit: true, unit: '円', unitPosition: 'AFTER' },
    消費税: { type: 'NUMBER', label: '消費税', digit: true, unit: '円', unitPosition: 'AFTER' },
    合計: { type: 'NUMBER', label: '合計', digit: true, unit: '円', unitPosition: 'AFTER' },
    備考: { type: 'MULTI_LINE_TEXT', label: '備考' },
    見積書: { type: 'FILE', label: '見積書' },
  }),
  layout: [
    row(['案件名', 420], ['確度', 110], ['受注予定日', 160]),
    row(['取引先コード', 150], ['取引先名', 300], ['支払条件', 220]),
    row(['担当者', 220]),
    { type: 'SUBTABLE', code: '見積明細', fields: [['品名', 300], ['単価', 130], ['数量', 90], ['税率', 100], ['金額', 140]].map(([code, w]) => ({ type: 'FIELD', code, size: { width: String(w) } })) },
    row(['小計', 170], ['消費税', 150], ['合計', 180]),
    row(['備考', 560]),
    row(['見積書', 320]),
  ],
  views: { 一覧: { type: 'LIST', id: '5520', name: '案件一覧', index: '0', fields: ['レコード番号', '案件名', '取引先名', '担当者', '確度', '受注予定日', '合計'], filterCond: '', sort: 'レコード番号 desc' } },
};
