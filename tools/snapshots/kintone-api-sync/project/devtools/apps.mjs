/*
 * 開発用の kintone（kintone-local）のアプリ。フィールドコードは本番のアプリと同じにしてある。
 *   31 取引先マスタ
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
  { id: '2', code: 'sasaki', name: '佐々木 香織', password: 'dev-only-pass' },
  { id: '3', code: 'mori', name: '森 拓也', password: 'dev-only-pass' },
  { id: '4', code: 'takahashi', name: '高橋 遥', password: 'dev-only-pass' },
  { id: '5', code: 'ito', name: '伊藤 大輔', password: 'dev-only-pass' },
  { id: '6', code: 'kato', name: '加藤 美穂', password: 'dev-only-pass' },
  { id: '7', code: 'yamada', name: '山田 翔太', password: 'dev-only-pass' },
];

export const TERMS = ['月末締め翌月末払い', '20日締め翌月10日払い', '月末締め翌々月10日払い', '前払い'];

export const customers = {
  id: '31', code: 'TORIHIKI', name: '取引先マスタ', icon: 'building',
  // API トークン（レコードの閲覧・追加・編集）：同期のスクリプト用
  tokens: [{ token: 'DevToken31aZ0r7Kq2Wm5Xc8Vb1Nn4Hh6Jj9Tt3Ll' }],
  fields: withCodes({
    ...SYSTEM,
    取引先コード: { type: 'SINGLE_LINE_TEXT', label: '取引先コード', required: true, unique: true },
    取引先名: { type: 'SINGLE_LINE_TEXT', label: '取引先名', required: true },
    取引区分: { type: 'DROP_DOWN', label: '取引区分', options: opts('取引中', '取引停止'), defaultValue: '取引中' },
    住所: { type: 'SINGLE_LINE_TEXT', label: '住所' },
    与信限度額: { type: 'NUMBER', label: '与信限度額', digit: true, unit: '円', unitPosition: 'AFTER' },
    支払条件: { type: 'DROP_DOWN', label: '支払条件', options: opts(...TERMS) },
    担当営業: { type: 'USER_SELECT', label: '担当営業' },
    基幹更新日: { type: 'DATE', label: '基幹更新日' },
    メモ: { type: 'MULTI_LINE_TEXT', label: 'メモ（営業）' },
  }),
  layout: [
    row(['取引先コード', 160], ['取引先名', 380], ['取引区分', 140]),
    row(['住所', 540]),
    row(['与信限度額', 200], ['支払条件', 260], ['基幹更新日', 170]),
    row(['担当営業', 280]),
    row(['メモ', 640]),
    row(['更新者', 220], ['更新日時', 220]),
  ],
  views: {
    一覧: { type: 'LIST', id: '5531', name: '一覧', index: '0', fields: ['取引先コード', '取引先名', '取引区分', '与信限度額', '担当営業', '更新者', '更新日時'], filterCond: '', sort: '取引先コード asc' },
  },
};
