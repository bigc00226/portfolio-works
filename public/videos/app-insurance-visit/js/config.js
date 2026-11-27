/*
 * ほけん訪問ノート — 保険代理店の営業支援アプリ（自主開発・保険代理店向け。保険会社「みほん生命」・料率・お客さまはすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-insurance-visit',
  title: '保険代理店の営業支援アプリの開発（必要保障額の試算・保険年齢・電子署名）',
  start: '2026-11-02T18:00',
  open: 'code', active: 'code',
  steps: ['仕様の確認', '保険年齢', '必要保障額', '保険料', 'アプリで確認', '署名と確認書', 'テスト・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'ほけん訪問ノート',
    sub: '保険代理店の営業支援アプリ — 訪問先で必要保障額の試算・見積もり・手書きの署名と確認書の PDF まで',
    url: 'Ionic・Angular（シグナル）・Capacitor（Preferences・Filesystem・Share）・Vitest ／ 保険会社・料率・お客さまはすべて架空',
    steps: ['仕様の確認', '保険年齢（契約日の満年齢・6 か月を超えたら 1 歳を加える）とテスト', '必要保障額（遺族の生活費＋教育費＋住居費 − 遺族年金 − 貯蓄）', '保険料（料率表・1 円未満は切り捨て）', 'アプリで確認（Web ビルドをスマホの大きさで）', '手書きの署名と確認書の PDF', 'テスト・コミット'],
  },
  project: { name: 'hoken-visit', path: 'C:\\dev\\hoken-visit' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: { pdf: '<div id="pdfPage" class="pdf-shot"><img src="assets/pdf/kakunin-c1-2026-11-02.webp" alt=""></div>' },
};
