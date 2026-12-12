/*
 * Google Apps Script で Gmail とスプレッドシートの業務自動化（自主開発・データは架空）— 法人注文メールの取り込み・朝のまとめ
 * （shared/kit/dom.js が読む設定）
 * Real: the project (tools/snapshots/data-gas-automation/project/) and every command's output (js/runs.js), run at each
 * stage by tools/snapshots/data-gas-automation/capture.js — the Apps Script code in src/ run by the project's local runtime
 * (tools/gas-local/: SpreadsheetApp, GmailApp, Session, Utilities, PropertiesService, ScriptApp on Node), its tests.
 * The Apps Script, Google Sheets and Gmail screens are reconstructions (shared/gws/); what they show comes from those runs.
 */
window.VIDEO = {
  id: 'data-gas-automation',
  title: 'Google Apps Script で Gmail とスプレッドシートの業務自動化（法人注文メールの取り込み・朝のまとめ） デモ',
  start: '2026-11-10T07:00',
  open: 'code', active: 'code',
  steps: ['要件と設計（clasp・ローカルの実行環境）', '受注メールの取り込みと突き合わせ', '朝のまとめとタイムゾーン', '数量の読み取り（全角の数字）', '動作確認（トリガー・シート・メール）'],
  intro: {
    kicker: '自主開発 — Google Apps Script の業務自動化',
    brand: 'MIHON GAS DEMO',
    sub: 'Gmail・スプレッドシート・時間主導型トリガー',
    url: '法人注文フォームのメールを Apps Script で受注一覧（スプレッドシート）に取り込み、毎朝 7 時に前日の注文のまとめを営業チームへメールで送る',
    steps: ['Gmail のラベルで注文メールを探す', '受注一覧に setValues でまとめて書く', 'メールとシートの突き合わせ', '毎朝 7 時のまとめメール', 'タイムゾーン（appsscript.json）', '全角の数字の数量'],
  },
  project: { name: 'mihon-gas', path: 'C:\\dev\\mihon-gas' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    gas: '<div class="gw-host" id="gwGas"></div>',
    sheets: '<div class="gw-host" id="gwSheets"></div>',
    gmail: '<div class="gw-host" id="gwGmail"></div>',
  },
};
