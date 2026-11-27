/*
 * 契約書チェック支援（自主開発・契約書は架空）— 条項の分割・注意する表現の検出・個人情報のマスキング（法的な助言ではない）
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-contract-check/project/ (Python 3.12, GiNZA 5.3 / ja_ginza 5.3 / spaCy 3.8),
 * run at each stage of the video by tools/snapshots/ai-contract-check/capture.js — every command's output (js/runs.js)
 * and the HTML report (js/site-snapshot.js) come from those runs.
 */
window.VIDEO = {
  id: 'ai-contract-check',
  title: '契約書チェック支援の開発（条項の分割・注意する表現の検出・個人情報のマスキング） デモ',
  start: '2026-11-11T07:00',
  open: 'code', active: 'code',
  steps: ['企画とデータ', '条項の分割', '個人情報のマスキング', '係り受けで注意する条項', 'レポートとテスト'],
  intro: {
    kicker: '自主開発 — 契約書チェック支援',
    brand: 'CONTRACT CHECK DEMO',
    sub: 'Python × GiNZA（spaCy）— 条項の分割・マスキング・係り受けのルール',
    url: '業務委託・NDA を読む前に「確かめる条項」の目印を（契約書は架空。法的な助言ではありません）',
    steps: ['架空の契約書 4 通と注釈', '第◯条・項・号に分ける（漢数字も）', '固有表現とルールで個人情報を隠す', '係り受けで注意する条項と否定', 'HTML のレポートと pytest'],
  },
  project: { name: 'contract-check', path: 'C:\\dev\\contract-check' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="report"></iframe></div></div>',
  },
  snapshot: {
    origin: 'file:///C:/dev/contract-check',
    css: '',
  },
};
