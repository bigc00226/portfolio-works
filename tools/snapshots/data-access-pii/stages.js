/*
 * The stages of the data-access-pii project (project/ = the finished code) — the three mistakes as first written, then
 * fixed in the order of the video. Used by capture.js (runs the real project at each stage) and build-files.js.
 *
 *   0  as first written: the ETL's service account has roles/bigquery.admin on the project (dataEditor alone had failed:
 *      no bigquery.jobs.create); the 基幹's password is written in etl/config.py; share.members has the e-mail address's
 *      SHA-256 (to join with the newsletter list) — anyone with the list can link it back
 *   1  least privilege: jobUser on the project + dataEditor on raw_ec / raw_pos / ops
 *   2  the password from Secret Manager (etl/secrets.py, .env locally) + secretAccessor on that secret only
 *   3  share.members' key is a random token (pii.member_tokens), no hash of the address
 */
const path = require('path');
const L = require('../_data/lib');

const BIND = 'iam/bindings.yaml', CONFIG = 'etl/config.py', SECRETS = 'etl/secrets.py', SHARE = 'sql/share/members.sql', TOKENS = 'sql/pii/member_tokens.sql', BUILD = 'build.py', ENVX = '.env.example';
const ADMIN_OK = '  - { who: etl-runner, role: roles/bigquery.jobUser, at: project }\n  - { who: etl-runner, role: roles/bigquery.dataEditor, at: "dataset:raw_ec" }\n  - { who: etl-runner, role: roles/bigquery.dataEditor, at: "dataset:raw_pos" }\n  - { who: etl-runner, role: roles/bigquery.dataEditor, at: "dataset:ops" }\n';
const ADMIN_BAD = '  - { who: etl-runner, role: roles/bigquery.admin, at: project }  # dataEditor だけだと読み込みが Access Denied だった\n';
const SECRET_BIND = '  - { who: etl-runner, role: roles/secretmanager.secretAccessor, at: "secret:mysql-etl-password" }  # pragma: allowlist secret（値ではなく名前）\n';
const PW_OK = 'MYSQL_PASSWORD = get_secret("mysql-etl-password")\n';
const PW_BAD = 'MYSQL_PASSWORD = "Mihon#etl2026"  # TODO: あとで Secret Manager に\n';
const IMP_OK = 'from dotenv import load_dotenv\n\nfrom .secrets import get_secret\n';
const IMP_BAD = 'from dotenv import load_dotenv\n';
const ENV_OK = 'SECRET_MYSQL_ETL_PASSWORD=\n';
const KEY_OK = '  t.member_key,  -- 乱数のトークン（元に戻せない）\n';
const KEY_BAD = '  TO_HEX(SHA256(LOWER(m.email))) AS email_hash,  -- メルマガの配信リストと突き合わせられるように\n';
const JOIN_OK = 'FROM `mihon-dwh-dev.raw_ec.members` AS m\nJOIN `mihon-dwh-dev.pii.member_tokens` AS t USING (member_id);\n';
const JOIN_BAD = 'FROM `mihon-dwh-dev.raw_ec.members` AS m;\n';
const STEPS_OK = 'STEPS = ["sql/ddl/00_datasets.sql", "sql/ddl/10_raw_ec.sql", "seed", "sql/pii/member_tokens.sql", "sql/share/members.sql"]\n';
const STEPS_BAD = 'STEPS = ["sql/ddl/00_datasets.sql", "sql/ddl/10_raw_ec.sql", "seed", "sql/share/members.sql"]\n';

const VARIANTS = {
  [BIND]: [[1, ADMIN_OK, ADMIN_BAD], [2, SECRET_BIND, '']],
  [CONFIG]: [[2, PW_OK, PW_BAD], [2, IMP_OK, IMP_BAD]],
  [ENVX]: [[2, ENV_OK, '']],
  [SHARE]: [[3, KEY_OK, KEY_BAD], [3, JOIN_OK, JOIN_BAD]],
  [BUILD]: [[3, STEPS_OK, STEPS_BAD]],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS, { absent: [[SECRETS, 1], [TOKENS, 2]] }),
  BIND, CONFIG, SECRETS, SHARE, TOKENS, BUILD, ENVX, ADMIN_OK, ADMIN_BAD, SECRET_BIND, PW_OK, PW_BAD, IMP_OK, ENV_OK, KEY_OK, KEY_BAD, JOIN_OK, JOIN_BAD, STEPS_OK,
};
