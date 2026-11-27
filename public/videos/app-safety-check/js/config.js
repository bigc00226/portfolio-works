/*
 * 安否確認アプリ（自主開発・データは架空）— 地震情報で自動配信・回答の集計・未回答者への再通知
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/app-safety-check/project/ (Kotlin Multiplatform: shared logic in commonMain, a Ktor
 * server, a Compose Multiplatform app), built and run at each stage of the video by
 * tools/snapshots/app-safety-check/capture.js — the outputs (js/runs.js), the admin page (js/site-snapshot.js) and the
 * app's screens (js/app-snapshot.js, rendered by Compose from the real composables) come from those runs.
 */
window.VIDEO = {
  id: 'app-safety-check',
  title: '安否確認アプリの開発（地震情報で自動配信・回答の集計・未回答者への再通知） デモ',
  start: '2026-11-01T20:40',
  open: 'code', active: 'code',
  steps: ['要件・設計', '地震情報で自動配信', '回答と部署の集計', '未回答者への再通知', '動作確認'],
  intro: {
    kicker: '自主開発 — 安否確認アプリ',
    brand: 'ANPI DEMO',
    sub: 'Kotlin Multiplatform × Compose Multiplatform × Ktor — 地震情報で自動配信・集計・再通知',
    url: '気象庁の地震情報（防災情報 XML）で安否確認を自動で始め、回答を部署の木で集計して、まだの人には再通知',
    steps: ['要件と拠点・部署の木・気象庁のサンプル電文', '震度の比べ方と、自動で始める条件', '社員のアプリ（Compose）と、管理画面への WebSocket の集計', '未回答の人への再通知（30 分ごと・3 回）', 'テストと、最後の集計'],
  },
  project: { name: 'anpi', path: 'C:\\dev\\anpi' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: {
    app: '<div class="st-pc ap-box"><div class="st-fit"><iframe id="apApp" title="localhost:4725"></iframe></div></div>',
  },
  snapshot: {
    origin: 'http://localhost:4725',
    css: '',
  },
};
