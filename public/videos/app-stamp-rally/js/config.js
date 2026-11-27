/*
 * みほん温泉 湯めぐりスタンプ — 観光地のデジタルスタンプラリー（自主開発・LINE ミニアプリ。温泉街・参加者はすべて架空）
 * （shared/kit/dom.js が読む設定）
 * The app is real: tools/snapshots/app-stamp-rally/project/ (Vue 3 + Vite with the LIFF SDK in mock mode, Hono on
 * Node.js, PGlite) run at each stage of the video by tools/snapshots/app-stamp-rally/capture.js — the app's screens
 * (js/app-snapshot.js), the admin page (js/web-snapshot.js) and every command's output (js/runs.js) come from those runs.
 */
window.VIDEO = {
  id: 'app-stamp-rally',
  title: '観光地のデジタルスタンプラリーの開発（LINE ミニアプリ・位置情報・景品の抽選） デモ',
  start: '2026-11-07T10:50',
  open: 'code', active: 'code',
  steps: ['要件・データ設計', '位置情報のチェックイン', 'スタンプの二度押し', '抽選の当選数の上限', '動作確認'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'みほん温泉 湯めぐりスタンプ',
    sub: 'LINE ミニアプリ（LIFF）× Vue × Hono — 位置情報・QR のチェックインと景品の抽選',
    url: 'Vue 3（Vite）・LIFF SDK（モック）・Hono（Node.js）・PostgreSQL（PGlite）・Vitest ／ 温泉街・参加者はすべて架空',
    steps: ['スポット・スタンプ・景品のテーブル', '位置の誤差まで含めた判定・LIFF の QR 読み取り', '二度押しでスタンプが 2 個', '同時の応募で当選数が上限を超える', 'QR・移動の速さ・抽選・運営の集計'],
  },
  project: { name: 'stamp-rally', path: 'C:\\dev\\stamp-rally' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: { admin: '<div id="adminPage" class="mb-page"></div>' },
};
