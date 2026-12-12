/*
 * public/videos/data-sql-modeling/js/files.js — what VS Code shows and types in the video, from the real project
 * (project/ + stages.js): the code on screen is the code that ran (capture.js).
 *
 *   node tools/snapshots/data-sql-modeling/build-files.js
 *
 * Stage 0 with three places still to write: the cleaning of the card's kana, phone number and issue date
 * (sql/stg/pos_cards.sql, typed as first written), the 名寄せ (sql/int/customer_map.sql) and the KPI's monthly CTE and final
 * SELECT (sql/mart/customer_kpi_monthly.sql, typed as first written). seed/ (git-ignored) appears when devtools/make_seed.py
 * runs: the first 40 lines of the cards' and members' CSV (typed.seedCards / seedMembers).
 */
const fs = require('fs');
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
const SEED = 'C:/Users/Administrator/Documents/movie-work/data-sql-modeling/mihon-customer/seed/';
const head = (f, n) => fs.readFileSync(SEED + f, 'utf8').replace(/\r\n/g, '\n').split('\n').slice(0, n).join('\n') + '\n';
L.buildFiles('data-sql-modeling', ST, {
  skip: [/^tools\/bq_local\.py$/],
  extraFiles: {
    'tools/bq_local.py': ST.text('tools/bq_local.py', 0),
  },
  holes: {
    cards: { file: ST.CARDS, from: "  REPLACE(name_kana, ' ', '') AS kana_norm,", to: "  SAFE.PARSE_DATE('%Y-%m-%d', issued_on) AS registered_on", todo: '  -- TODO: カナ氏名・電話番号を EC と同じ形に、発行日を DATE に' },
    map: { file: ST.MAP, from: 'WITH accounts AS (', to: 'FROM accounts;', todo: null },
    kpi: { file: ST.KPI, from: 'monthly AS (  -- 顧客ごと・月ごと', to: 'GROUP BY m.month;', todo: null },
  },
  typed: {
    date: lines(ST.DATE_OK),
    norm: lines(ST.NORM_OK),
    cust: [...lines(ST.CUST_OK), 'monthly AS (  -- 顧客ごと・月ごと'],
    newOk: lines(ST.NEW_OK),
    joinOk: lines(ST.JOIN_OK),
    seedCards: head('pos_cards.csv', 40),
    seedMembers: head('ec_members.csv', 40),
  },
  want: {
    [ST.CARDS]: [ST.text(ST.CARDS, 0), ST.text(ST.CARDS, 1), ST.text(ST.CARDS, 2)],
    [ST.MAP]: ST.text(ST.MAP, 0),
    [ST.KPI]: [ST.text(ST.KPI, 0), ST.text(ST.KPI, 3)],
  },
  openDirs: ['sql', 'sql/stg', 'sql/int', 'sql/mart'],
  extraDirs: ['.venv'],
});
