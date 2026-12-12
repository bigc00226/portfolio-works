/*
 * 開発用の kintone（kintone-local）のデータを作る：dev-data/apps.json（アプリ・ユーザー）と、これまでの修繕依頼（架空）
 *   npm run seed
 * 対応期限は、これまで総務の担当がカレンダーを見て手で入れていた値
 */
import fs from 'node:fs';
import { users, repairs } from './apps.mjs';

const DIR = 'dev-data';
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(`${DIR}/records`, { recursive: true });

const layout = (app) => app.layout.map((r) => ({ ...r, fields: r.fields.map((c) => ({ ...c, type: app.fields[c.code].type })) }));
const apps = [{ ...repairs, layout: layout(repairs), revision: 5, createdAt: '2026-04-01T00:00:00Z' }];
fs.writeFileSync(`${DIR}/apps.json`, JSON.stringify({ users, loginUser: 'Administrator', apps, plugins: [] }, null, 1));

const user = (code) => { const u = users.find((x) => x.code === code); return { code: u.code, name: u.name }; };
const v = (type, value) => ({ type, value });
// 受付日・緊急度・件名・店舗・場所・依頼先・状況・完了日・対応期限（手で入れた値）・依頼した人
const ROWS = [
  ['2026-10-02', '中', '自動ドアの開閉が遅い', '駅前店', '正面入口', '自動ドアの業者', '完了', '2026-10-06', '2026-10-07', 'kubo'],
  ['2026-10-06', '低', '倉庫の棚板がたわんでいる', '本店', 'バックヤード 倉庫', '店舗で対応', '完了', '2026-10-13', '2026-10-14', 'ogawa'],
  ['2026-10-09', '高', '冷蔵ケースの温度が上がる', '港北店', '1 階 食品売り場', '冷凍・冷蔵の業者', '完了', '2026-10-13', '2026-10-13', 'hara'],
  ['2026-10-15', '中', '照明が 2 本切れている', '緑ヶ丘店', '2 階 衣料売り場', '電気工事の業者', '完了', '2026-10-19', '2026-10-20', 'ogawa'],
  ['2026-10-21', '低', '休憩室の壁紙のはがれ', '川沿い店', '休憩室', '内装の業者', '完了', '2026-10-27', '2026-10-28', 'kubo'],
  ['2026-10-26', '中', 'エアコンから水が落ちる', '本店', '3 階 事務所', '空調の業者', '完了', '2026-10-29', '2026-10-29', 'ogawa'],
  ['2026-10-30', '中', '駐車場の白線が消えかけている', '港北店', '駐車場', '外構の業者', '完了', '2026-11-05', '2026-11-04', 'hara'],
  ['2026-11-02', '高', 'レジ横のコンセントが焦げている', '駅前店', '1 階 レジ', '電気工事の業者', '完了', '2026-11-04', '2026-11-04', 'kubo'],
  ['2026-11-05', '低', '案内板の文字がかすれている', '緑ヶ丘店', 'エレベーター前', '看板の業者', '完了', '2026-11-11', '2026-11-12', 'ogawa'],
  ['2026-11-09', '中', '搬入口のシャッターが重い', '川沿い店', '搬入口', 'シャッターの業者', '手配済み', '', '2026-11-12', 'kubo'],
  ['2026-11-10', '低', '試着室のカーテンレールが外れた', '緑ヶ丘店', '2 階 試着室', '店舗で対応', '手配済み', '', '2026-11-17', 'ogawa'],
  ['2026-11-11', '中', '女子トイレの換気扇が鳴る', '本店', '2 階 女子トイレ', '空調の業者', '手配済み', '', '2026-11-16', 'hara'],
  ['2026-11-12', '高', '入口のマットがめくれて危ない', '港北店', '正面入口', '店舗で対応', '手配済み', '', '2026-11-13', 'hara'],
  ['2026-11-12', '低', '事務所のブラインドが下りない', '駅前店', '2 階 事務所', '内装の業者', '受付', '', '2026-11-19', 'kubo'],
  ['2026-11-13', '中', '外壁のタイルが 1 枚浮いている', '川沿い店', '北側の外壁', '', '受付', '', '2026-11-18', 'ogawa'],
];
const records = ROWS.map(([day, urgency, title, shop, place, vendor, status, done, due, who], i) => {
  const at = `${day}T0${(i % 5) + 1}:${String(10 + ((i * 7) % 50)).padStart(2, '0')}:00Z`;
  const u = user(who);
  return {
    $id: v('__ID__', String(i + 1)), $revision: v('__REVISION__', status === '受付' ? '1' : '3'),
    $meta: { creator: u, modifier: status === '受付' ? u : user('nishida'), created: at, updated: at },
    件名: v('SINGLE_LINE_TEXT', title), 店舗: v('DROP_DOWN', shop), 場所: v('SINGLE_LINE_TEXT', place), 内容: v('MULTI_LINE_TEXT', ''),
    受付日: v('DATE', day), 緊急度: v('DROP_DOWN', urgency), 対応期限: v('DATE', due), 依頼先: v('SINGLE_LINE_TEXT', vendor),
    状況: v('DROP_DOWN', status), 完了日: v('DATE', done),
  };
});
fs.writeFileSync(`${DIR}/records/41.json`, JSON.stringify(records));

console.log(`dev-data: ${apps.map((a) => `${a.id} ${a.name}`).join(' / ')}`);
console.log(`  修繕依頼 ${records.length} 件（架空のデータ）`);
