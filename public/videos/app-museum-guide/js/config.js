/*
 * サンプル美術館 音声ガイド — 美術館の音声ガイド PWA（自主開発・美術館・博物館向け。美術館・作品・解説はすべて架空）
 * （shared/kit/dom.js が読む設定）
 */
window.VIDEO = {
  id: 'app-museum-guide',
  title: '美術館の音声ガイド PWA の開発（オフライン再生・多言語・更新の配信）',
  start: '2026-11-06T16:55',
  open: 'code', active: 'code',
  steps: ['仕様の確認', 'サービスワーカー', '展示番号と 3 か国語', 'オフラインで続きから', 'インストールと更新の配信', 'テスト・コミット'],
  intro: {
    kicker: 'モバイルアプリ開発・自主開発',
    brand: 'サンプル美術館 音声ガイド',
    sub: '美術館の音声ガイド PWA — 来館者のスマホで、展示番号を入れて聞く（日本語・English・中文）。館内の電波がなくても聞ける',
    url: 'PWA・SvelteKit 2（Svelte 5）・Service Worker・Vitest・Playwright・音声は Kokoro-82M でこの PC の中で合成 ／ 美術館・作品はすべて架空',
    steps: ['仕様の確認（オフライン・3 か国語・更新の配信）', 'サービスワーカー：アプリ本体と音声のキャッシュ', '展示番号と 3 か国語：言語の切り替え', 'オフラインで「続きから」：Range と 206', 'ホーム画面に追加・特別展示の配信・古い版', 'テスト・コミット'],
  },
  project: { name: 'museum-guide', path: 'C:\\dev\\museum-guide' },
  pins: 'explorer edge chrome:browser vscode:code ../mobile/android.svg:emu',
};
