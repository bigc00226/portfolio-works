/*
 * The stages of the data-dataform project (project/ = the finished code) — the three mistakes as first written, then fixed
 * in the order of the video. Used by capture.js and build-files.js.
 *
 *   0  as first written: staging.stg_orders reads raw as one row per order (raw gets an order again every time it is
 *      updated → duplicates); the tables after it don't wait for its assertions (Dataform runs them anyway);
 *      marts.fct_orders is incremental without a uniqueKey (an updated order is INSERTed again); amount includes the
 *      shipping fee; the CI only compiles
 *   1  fct_orders and kpi_daily_sales wait for the assertions of what they read (dependOnDependencyAssertions)
 *   2  stg_orders keeps the newest row of an order (QUALIFY)
 *   3  fct_orders has a uniqueKey (MERGE)
 *   4  the sales without the shipping fee: item_amount in stg_orders and fct_orders (kpi_daily_sales still reads amount)
 *   5  the CI also runs everything on empty raw tables
 *   6  kpi_daily_sales reads item_amount
 */
const path = require('path');
const L = require('../_data/lib');

const STG = 'definitions/staging/stg_orders.sqlx', FCT = 'definitions/marts/fct_orders.sqlx', KPI = 'definitions/marts/kpi_daily_sales.sqlx';
const CI = '.github/workflows/dataform.yml';
const lines = (a) => a.join('\n') + '\n';

const WAIT = '  dependOnDependencyAssertions: true,\n';
const QUALIFY = lines([
  '-- 同じ注文が、更新されるたびに届く。いちばん新しい行だけを使う',
  'qualify row_number() over (partition by order_id order by updated_at desc, _loaded_at desc) = 1',
]);
const KEY_OK = '  uniqueKey: ["order_id"],\n' + WAIT;
const STG_AMOUNT = '  amount - shipping_fee as item_amount,\n';
const STG_RULE = '      "item_amount >= 0",\n';
const FCT_AMOUNT = '  item_amount,\n';
const KPI_OK = lines([
  '  sum(if(status != "キャンセル", item_amount, 0)) as sales,',
  '  round(safe_divide(sum(if(status != "キャンセル", item_amount, 0)), countif(status != "キャンセル"))) as avg_order_value,',
]);
const KPI_BAD = KPI_OK.split('item_amount').join('amount');
const CI_OK = lines([
  '      # コンパイルは ref と設定しか確かめない。空の raw に対して全部を作り、SQL の誤りを見つける',
  '      - uses: actions/setup-python@v5',
  '        with:',
  '          python-version: "3.12"',
  '      - run: pip install -r requirements.txt',
  '      - name: 空のテーブルで実行',
  '        run: python tools/df_local.py run --empty',
]);

const VARIANTS = {
  [STG]: [[2, QUALIFY, ''], [4, STG_AMOUNT, '  amount,\n'], [4, STG_RULE, '      "amount >= 0",\n']],
  [FCT]: [[1, WAIT, ''], [3, KEY_OK, WAIT], [4, FCT_AMOUNT, '  amount,\n']],
  [KPI]: [[1, WAIT, ''], [6, KPI_OK, KPI_BAD]],
  [CI]: [[5, CI_OK, '']],
};

module.exports = {
  ...L.stages(path.join(__dirname, 'project'), VARIANTS),
  STG, FCT, KPI, CI, WAIT, QUALIFY, KPI_OK, CI_OK,
};
