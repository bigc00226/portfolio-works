/*
 * The stages of the data-sql-modeling project (project/ = the finished code) — the three mistakes as first written, then
 * fixed in the order of the video. Used by capture.js (runs the real project at each stage) and build-files.js.
 *
 *   0  as first written: stg.pos_cards reads the card's issue date with one format only (SAFE.PARSE_DATE → NULL for the old
 *      registers' 2024/04/01 and the head office's 20240401) and cleans the phone number and kana like the EC's form data
 *      (REPLACE of '-' and ' ' only: half-width kana, a full-width space, full-width digits, 「ー」 as a hyphen, brackets and
 *      spaces stay); the KPI joins the per-account customer_map for the registration date (fan-out: a customer with an EC
 *      account and a card is counted twice)
 *   1  the issue date: three formats (COALESCE)
 *   2  the phone number and kana: NORMALIZE(…, NFKC) and REGEXP_REPLACE
 *   3  the KPI: one row per customer (customers CTE) before the join
 */
const path = require('path');
const L = require('../_data/lib');

const CARDS = 'sql/stg/pos_cards.sql', MAP = 'sql/int/customer_map.sql', KPI = 'sql/mart/customer_kpi_monthly.sql';
const DATE_OK = "  COALESCE(\n    SAFE.PARSE_DATE('%Y-%m-%d', issued_on),  -- 新しいレジ\n    SAFE.PARSE_DATE('%Y/%m/%d', issued_on),  -- 古いレジ\n    SAFE.PARSE_DATE('%Y%m%d', issued_on)  -- 本部の再発行\n  ) AS registered_on\n";
const DATE_BAD = "  SAFE.PARSE_DATE('%Y-%m-%d', issued_on) AS registered_on\n";
const NORM_OK = "  REGEXP_REPLACE(NORMALIZE(name_kana, NFKC), r'\\s', '') AS kana_norm,  -- 半角カナ・全角スペース\n  REGEXP_REPLACE(NORMALIZE(phone, NFKC), r'[^0-9]', '') AS phone_norm,  -- 全角・長音・括弧・空白\n";
const NORM_BAD = "  REPLACE(name_kana, ' ', '') AS kana_norm,\n  REPLACE(phone, '-', '') AS phone_norm,\n";
const CUST_OK = 'customers AS (  -- 顧客ごとにまとめる：いちばん早い登録日\n  SELECT customer_id, MIN(registered_on) AS first_registered\n  FROM `mihon-dwh-dev.int.customer_map`\n  GROUP BY customer_id\n),\n';
const NEW_OK = '  COUNTIF(DATE_TRUNC(c.first_registered, MONTH) = m.month) AS new_customers\n';
const NEW_BAD = '  COUNTIF(DATE_TRUNC(c.registered_on, MONTH) = m.month) AS new_customers\n';
const JOIN_OK = 'JOIN customers AS c USING (customer_id)\n';
const JOIN_BAD = 'JOIN `mihon-dwh-dev.int.customer_map` AS c USING (customer_id)  -- 登録日（新規の判定）\n';

const VARIANTS = {
  [CARDS]: [[1, DATE_OK, DATE_BAD], [2, NORM_OK, NORM_BAD]],
  [KPI]: [[3, CUST_OK, ''], [3, NEW_OK, NEW_BAD], [3, JOIN_OK, JOIN_BAD]],
};

module.exports = { ...L.stages(path.join(__dirname, 'project'), VARIANTS), CARDS, MAP, KPI, DATE_OK, NORM_OK, CUST_OK, NEW_OK, JOIN_OK };
