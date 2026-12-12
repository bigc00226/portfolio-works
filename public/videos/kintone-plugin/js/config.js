/*
 * kintone プラグイン「営業日で期限を入れる」（自主開発・データは架空）— 修繕依頼アプリの対応期限を、土日・祝日・会社の休業日を
 * 除いた営業日で入れる（shared/kit/dom.js が読む設定）
 * Real: the plugin project (tools/snapshots/kintone-plugin/project/, made from cli-kintone's JavaScript template) and
 * every command's output (js/runs.js) — the seed, npm run holidays on the Cabinet Office's holiday CSV, node:test,
 * cli-kintone plugin keygen / pack / upload, the REST API that adds the plugin to the app, ESLint — run at each stage by
 * tools/snapshots/kintone-plugin/capture.js against the kintone stand-in tools/kintone-local (self-made from cybozu
 * developer network's public specifications — not kintone). The kintone screens are that stand-in's (a reconstructed
 * look) with the plugin running in them (js/site-snapshot.js): the settings screen is the plugin's own html/config.html,
 * and every due date on screen is what js/eigyobi.js computed.
 */
window.VIDEO = {
  id: 'kintone-plugin',
  title: 'kintone プラグイン「営業日で期限を入れる」（設定画面・祝日の CSV・年末年始） デモ',
  start: '2026-11-13T11:25',
  open: 'code', active: 'code',
  steps: ['要件と設計（プラグインのテンプレート・祝日の CSV）', '営業日の計算（日付とタイムゾーン）', '祝日（内閣府の CSV）', 'パッケージとプラグインの設定', '年末年始（会社の休業日）と動作確認'],
  intro: {
    kicker: '自主開発 — kintone プラグイン',
    brand: 'MIHON KINTONE DEMO',
    sub: 'JavaScript × cli-kintone × node:test — 修繕依頼アプリの対応期限',
    url: '店舗から総務への修繕依頼で、受付日と緊急度から対応期限を営業日で入れるプラグイン。使うフィールドと日数はプラグインの設定画面で選び、祝日は内閣府の CSV から作る',
    steps: ['cli-kintone のテンプレート', '営業日の計算を画面とテストで共有', '日付とタイムゾーン（toISOString）', '内閣府「国民の祝日」の CSV', '署名の鍵とプラグイン ID', '設定の値は文字列だけ', '会社の休業日（年末年始）'],
  },
  project: { name: 'eigyobi-plugin', path: 'C:\\dev\\eigyobi-plugin' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    kintone: '<div class="st-pc kt-box"><div class="st-fit"><iframe id="ktApp" title="localhost:4796"></iframe></div></div>',
  },
  snapshot: { origin: 'http://localhost:4796' },
};
