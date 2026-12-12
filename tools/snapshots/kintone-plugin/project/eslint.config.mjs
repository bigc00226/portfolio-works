// テンプレートの設定は @cybozu/eslint-config 25 と合わない（flat/lib が配列でなくなった）ので、flat/presets を使う
import kintoneConfig from '@cybozu/eslint-config/flat/presets/kintone-customize-prettier.js';
import nodeConfig from '@cybozu/eslint-config/flat/presets/node-prettier.js';

const BROWSER = ['js/**/*.js'];
const NODE = ['tests/**/*.js', 'scripts/**/*.mjs', '*.mjs'];
const only = (configs, files) => configs.map((c) => ({ ...c, files }));

/** @type {import("eslint").Linter.Config[]} */
export default [
  { ignores: ['dist/', 'dev-data/', 'devtools/', 'js/holidays.js'] },
  // kintone の画面で動くファイル（<script> で読み込まれる。eigyobi.js はテストからも読む）
  ...only(kintoneConfig, BROWSER),
  {
    files: BROWSER,
    languageOptions: {
      sourceType: 'script',
      globals: { Eigyobi: 'readonly', module: 'readonly', require: 'readonly' },
    },
  },
  // node で動くファイル（テスト・祝日のスクリプト）
  ...only(nodeConfig, NODE),
  { files: ['**/*.mjs'], languageOptions: { sourceType: 'module' } },
  {
    files: [...BROWSER, ...NODE],
    rules: { 'prettier/prettier': ['error', { singleQuote: true }] },
  },
];
