/*
 * 現場日報 — 建設現場の日報・写真アプリ（自主開発・建設会社・工務店向け。会社・現場・写真はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-site-report',
  title: '建設現場の日報・写真アプリの開発（写真の向き・小黒板の合成・改ざん検知・PDF）',
  start: '2026-11-08T18:30',
  open: 'code', active: 'code',
  steps: ['仕様の確認', '写真の加工（サーバー）', 'アプリで日報と写真', '事務所の画面：写真の向き', '改ざん検知', '提出用：位置情報と PDF', 'テスト・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: '現場日報',
    sub: '建設現場の日報・写真アプリ — 職長が天候・作業員・写真を送る → サーバーで写真を加工（向き・縮小・小黒板・改ざん検知）→ 事務所の画面と PDF',
    url: 'React Native（Expo）・Node.js（jpeg-js・piexifjs・resvg / WebAssembly・pdf-lib）・node:test ／ 会社・現場・写真はすべて架空',
    steps: ['仕様の確認（提出用の写真のルール）', '写真の加工：縮小・小黒板の合成・EXIF・ハッシュ', 'アプリで日報と写真（圏外なら端末に保存）', '事務所の画面：縦の写真が横倒し', '改ざん検知：ハッシュが合わない', '提出用は位置情報なし・日報 PDF', 'テスト・コミット'],
  },
  project: { name: 'genba-nippo', path: 'C:\\dev\\genba-nippo' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
  pages: { office: '<div id="officePage" class="mb-page"></div>', pdf: '<div id="pdfPage" class="pdf-shot"><img src="assets/pdf/nippo-2026-11-08.webp" alt=""></div>' },
};
