/*
 * ヨンダラ — クリニックの順番待ち・呼び出しアプリ（自主開発・クリニック向け。クリニック・患者さん・受付はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-clinic-queue',
  title: 'クリニックの順番待ち・呼び出しアプリの開発（待ち時間の目安・不在・つながり直し）',
  start: '2026-11-11T15:00',
  open: 'code', active: 'code',
  steps: ['仕様の確認', '待ち時間の目安', '受付とアプリ', '呼出と不在', 'つながり直し', 'テスト・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'ヨンダラ',
    sub: 'クリニックの順番待ち・呼び出しアプリ — 受付番号・待ち時間の目安・呼出をスマホへ（車の中でも待てる）',
    url: 'React Native（Expo）・Node.js（SQLite・WebSocket）・待合室の表示と受付の画面（Chrome）・node:test ／ クリニック・患者さんはすべて架空',
    steps: ['仕様の確認', '待ち時間の目安（直近 5件の平均）とテスト', '受付：アプリで受付番号・受付の画面・待合室の表示', '呼出・「あと 3人」の通知・不在は 3人あとへ', '電波が切れても、つながり直したら追いつく', 'テスト・コミット'],
  },
  project: { name: 'yondara', path: 'C:\\dev\\yondara' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: { staff: '<div id="staffPage" class="mb-page"></div>', board: '<div id="boardPage" class="mb-page"></div>' },
};
