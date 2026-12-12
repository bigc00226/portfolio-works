/*
 * public/videos/data-access-pii/js/files.js — what VS Code shows and types in the video, from the real project
 * (project/ + stages.js): the code on screen is the code that ran (capture.js).
 *
 *   node tools/snapshots/data-access-pii/build-files.js
 *
 * Stage 0 (as first written): bigquery.admin for the ETL's service account, the 基幹's password in etl/config.py and the
 * e-mail address's SHA-256 in share.members. etl/secrets.py and sql/pii/member_tokens.sql are created in the video (typed
 * whole); the fixes are typed over the lines as first written. seed/ (git-ignored) appears when devtools/make_seed.py runs.
 */
const fs = require('fs');
const L = require('../_data/lib');
const ST = require('./stages');

const lines = (s) => s.replace(/\n$/, '').split('\n');
const SEED = 'C:/Users/Administrator/Documents/movie-work/data-access-pii/mihon-platform/seed/';
const head = (f, n) => fs.readFileSync(SEED + f, 'utf8').replace(/\r\n/g, '\n').split('\n').slice(0, n).join('\n') + '\n';
L.buildFiles('data-access-pii', ST, {
  skip: [/^tools\/bq_local\.py$/, new RegExp('^' + ST.SECRETS.replace('.', '\\.') + '$'), new RegExp('^' + ST.TOKENS.replace(/\./g, '\\.') + '$')],
  extraFiles: {
    'tools/bq_local.py': ST.text('tools/bq_local.py', 0),
  },
  typed: {
    adminOk: lines(ST.ADMIN_OK),
    secretBind: lines(ST.SECRET_BIND),
    secrets: [...lines(ST.finished(ST.SECRETS)), ''],
    imp: lines(ST.IMP_OK).slice(1),
    pw: lines(ST.PW_OK),
    envx: lines(ST.ENV_OK),
    env: ['MYSQL_HOST=127.0.0.1', 'SECRET_MYSQL_ETL_PASSWORD=dev-only-password', ''],
    tokens: [...lines(ST.finished(ST.TOKENS)), ''],
    key: lines(ST.KEY_OK),
    join: lines(ST.JOIN_OK),
    steps: lines(ST.STEPS_OK),
    seedMembers: head('members.csv', 40),
    seedNews: head('newsletter.csv', 40),
  },
  want: {
    [ST.BIND]: [ST.text(ST.BIND, 1), ST.text(ST.BIND, 2)],
    [ST.CONFIG]: ST.text(ST.CONFIG, 2),
    [ST.SECRETS]: ST.finished(ST.SECRETS),
    [ST.ENVX]: ST.text(ST.ENVX, 2),
    [ST.TOKENS]: ST.finished(ST.TOKENS),
    [ST.SHARE]: ST.text(ST.SHARE, 3),
    [ST.BUILD]: ST.text(ST.BUILD, 3),
  },
  openDirs: ['etl', 'iam', 'sql', 'sql/share'],
  extraDirs: ['.venv'],
});
