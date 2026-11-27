/*
 * 点検・作業指示 — ビル設備の保守点検・作業指示システム（自主開発・ビルメンテナンス会社向け。会社・ビル・技術者はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'sys-facility-maintenance',
  title: 'ビル設備の保守点検・作業指示システムの開発（定期点検の自動生成・技術者の割り当て・報告書）',
  start: '2026-11-14T07:30',
  open: 'code', active: 'code',
  steps: ['仕様の確認', '点検日の計算', '作業指示の自動生成', '事務所の画面', '現場の報告とライブ更新', '報告書 PDF', 'テスト・コミット'],
  intro: {
    kicker: 'システム開発・自主開発',
    brand: '点検・作業指示（サンプルビルサービス）',
    sub: 'ビル設備の保守点検と作業指示 — 点検計画から毎朝の作業指示と割り当て、現場の報告をすぐに事務所とお客様へ、月ごとの点検報告書',
    url: 'Ruby on Rails 8.1・Ruby 4.0・SQLite・Solid Queue・Turbo Streams・Prawn・Minitest ／ 会社・ビル・技術者はすべて架空',
    steps: ['仕様の確認（月次・年次・法定の点検）', '点検日の計算：31 日・消防用設備等', '毎朝の作業指示の自動生成と技術者の割り当て', '事務所の画面：SQL の数', '現場の報告とライブ更新：お客様ごとに', '点検報告書（PDF）', 'テスト・コミット'],
  },
  project: { name: 'tenken', path: 'C:\\dev\\tenken' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: {
    office: '<div id="officePage" class="mb-page"></div>',
    pa: '<div id="paPage" class="mb-page"></div>',
    pb: '<div id="pbPage" class="mb-page"></div>',
    pdf: '<div id="pdfPage" class="pdf-shot"><img src="assets/pdf/tenken-1-202611.webp" alt=""></div>',
  },
};
