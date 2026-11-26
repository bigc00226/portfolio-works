/*
 * 食品卸の在庫・発注管理システム（自主開発）— shared/kit/dom.js が読む設定
 * A self-developed project: no client, no public site. The app runs on the developer's PC (localhost:8080); every
 * company, product and figure in it is invented (サンプル食材卸・サンプル乳業 …).
 */
window.VIDEO = {
  id: 'sys-inventory-order',
  title: '在庫・発注管理システム — 発注点・賞味期限の引当・発注書 PDF デモ',
  start: '2026-11-01T17:00',
  open: 'code', active: 'code',
  steps: ['要件と開発用データ', '発注点・安全在庫', '賞味期限の引当（FEFO）', '在庫・発注提案の画面', '発注書 PDF', '型チェック・テスト・コミット'],
  intro: {
    kicker: '自主開発 — 食品卸・業務用食材向け',
    brand: '在庫・発注管理システム',
    sub: '出荷実績から発注点を計算し、賞味期限の早いロットから引き当て、発注書を PDF で',
    url: 'localhost:8080 — Node.js / TypeScript・PostgreSQL（PGlite）・pdf-lib',
    steps: ['要件と開発用データ（PostgreSQL）', '安全在庫・発注点・納品予定日（営業日）', '賞味期限の早いロットからの引当（FEFO・最低残存日数）', '在庫一覧と発注提案の画面', '仕入先ごとの発注書と PDF', '型チェック・テスト・コミット'],
  },
  store: { name: '在庫・発注管理', handle: 'stock-order', domain: 'localhost:8080', initials: '在', avatar: '#2f9e8f' },
  project: { name: 'stock-order', path: 'C:\\dev\\stock-order' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: { pdf: '<div class="pv" id="pv"><img id="pvImg" alt=""><div id="pvSpots"></div></div>' },
};
