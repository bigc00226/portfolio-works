/*
 * The project in VS Code (C:\dev\kanucha-concierge): the plugin this video writes (its source is js/plugin-src.js — the
 * same files the real WordPress of the captures runs) and the request from the resort's web team. No address of the
 * real sites is written in these files: the booking pages and LINE are settings (typed in the admin, blurred).
 */
(function () {
  'use strict';
  const PL = window.KC_PLUGIN;
  const files = {};
  const REQ = [
    '# 訪沖旅行者向け LP：AI コンシェルジュと予約導線',
    '',
    '依頼：カヌチャリゾート Web チーム（2026-11-10）',
    '対象：英語 LP・繁體中文 LP（日本語サイトは問い合わせ導線のみ共通）',
    '',
    '## 課題',
    '- 海外からの問い合わせ（メール・電話）が増え、返信に 1〜2 日かかっている',
    '- 「子ども連れで楽しめる？」「日本語が話せなくても大丈夫？」など、Q&A に答えがある質問が多い',
    '- LP を読んだあと、宿泊・アクティビティの予約ページに進む人が少ない',
    '',
    '## AI コンシェルジュ（チャット）',
    '- 見ているページの言語で答える（English / 繁體中文 / 日本語）',
    '- 答えるのはサイトの Q&A と今の季節のアクティビティの情報だけ（料金・プランを作らない）',
    '- おすすめは 3 つまで。空き状況（アクティビティ予約システムの在庫）を添える',
    '- 回答の下に「宿泊を予約」「アクティビティを予約」— 予約ページは訪問者の言語で開く',
    '- 予約の案内のあとに「LINE 友だち追加で 10%OFF クーポン」',
    '',
    '## 公開',
    '- 2026-11-16（月）英語・繁體中文 LP に同時公開',
    '',
  ].join('\n');
  files['docs/request.md'] = REQ;
  files['README.md'] = [
    '# Kanucha Concierge',
    '',
    'WordPress プラグイン：訪沖旅行者向け LP の多言語 AI コンシェルジュ。',
    '',
    '- 設定：設定 › AI コンシェルジュ（API キー・回答する言語・予約ページ・LINE）',
    '- 知識：Q&A（AI 用）とアクティビティ（季節ごと・空き状況）',
    '- API：POST /wp-json/kanucha/v1/chat',
    '- 開発：wp-env（http://localhost:8888）',
    '',
  ].join('\n');
  const P = PL.files(0);
  for (const [p, t] of Object.entries(P)) files[PL.DIR + p] = t;
  window.FILES = { files, REQ, P, FINAL: PL.files(1) };
})();
