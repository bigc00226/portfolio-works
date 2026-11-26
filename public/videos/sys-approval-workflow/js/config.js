/*
 * 稟議・承認ワークフロー（自主開発・データは架空）— 承認ルートの自動組み立てと、同時の承認で段が飛ばない仕組み
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/sys-approval-workflow/project/ (Next.js 16 + PGlite, PostgreSQL in WebAssembly),
 * run at each stage of the video by tools/snapshots/sys-approval-workflow/capture-app.js — its screens
 * (js/site-snapshot.js) and every command's output (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'sys-approval-workflow',
  title: '稟議・承認ワークフローの開発（承認ルートの自動組み立て・同時承認の防止） デモ',
  start: '2026-11-10T16:00',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', '承認ルートの組み立て', '申請と承認', '自分の申請', '同時承認の防止', '動作確認'],
  intro: {
    kicker: '自主開発 — 稟議・承認ワークフロー',
    brand: 'RINGI DEMO',
    sub: 'Next.js × PostgreSQL — 承認ルートの自動組み立てと、同時承認の防止',
    url: '金額・種類・不在から承認ルートを組み立て、本人と代理が同時に承認しても段は 1 つだけ進む',
    steps: ['稟議規程とテーブル設計（PostgreSQL）', '承認ルートの組み立てと単体テスト', '申請・承認の API と画面', '自分の申請を自分で承認しない', '同時承認のテストと楽観的ロック', '代理の承認から決裁まで'],
  },
  project: { name: 'approval-flow', path: 'C:\\dev\\approval-flow' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4640"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4640',
    css: '',
  },
};
