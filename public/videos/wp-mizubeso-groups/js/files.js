/*
 * The project in VS Code (C:\work\mizubeso-wp): the site's wp-content in git — the plugin this video writes
 * (wp-content/plugins/mizube-groups: its source is js/plugin-src.js, the same files the real WordPress of the captures
 * runs) and the request. Prices for schools / companies, the guide ratio and the equipment are the demo's; the MEGA SUP
 * charter follows the live /event-sup/ page (¥18,000 税別 per boat, 2 hours).
 */
(function () {
  'use strict';
  const PL = window.MZ_PLUGIN;
  const P = PL.DIR;
  const files = {};

  files['README.md'] = [
    '# 水辺荘 Web サイト（WordPress）',
    '',
    '- テーマ：GeneratePress（GP Premium）・GenerateBlocks',
    '- 独自プラグイン：wp-content/plugins/mizube-groups（団体予約）',
    '- 本番へは GitHub Actions でデプロイ（main ブランチ）',
  ].join('\n');

  files['docs/group-booking.md'] = [
    '# 団体予約（教育旅行・企業・団体）',
    '',
    '## ご依頼',
    '',
    '- 学校の教育旅行・企業研修のお問い合わせが増え、メール・電話・Excel のやり取りが限界',
    '- 団体専用の予約フォーム（人数を入れると、その場で見積もり）',
    '- 団体の代表者から届く名簿（CSV）の一括登録、生徒と引率者の一覧',
    '- 参加者全員の安全問診（事前）と当日の体調、参加可否',
    '- 代表者への連絡は LINE（公式アカウントの友だち）とメール',
    '- ガイド・機材の割り当て、団体別の予約台帳、月ごとのレポート',
    '',
    '## 料金（税込）',
    '',
    '| プラン | 料金 |',
    '| --- | --- |',
    '| 教育旅行 SUP 体験（大岡川・90分） | 4,950円／人 |',
    '| MEGA SUP 貸切（2時間・1艇 8名まで） | 19,800円／艇（サイトの「18,000円〜 税別」） |',
    '| 企業研修・チームビルディング SUP（2時間） | 6,600円／人 |',
    '',
    '- 団体割引：生徒・参加者と引率者・スタッフの**合計が 20名以上**で 10%引き（MEGA SUP は艇単位なので対象外）',
    '',
    '## 安全',
    '',
    '- ガイド（SIJ 公認インストラクター）1名あたり参加者 8名まで',
    '- 安全問診は**参加者全員（引率者・スタッフも）**：持病・服薬・泳ぎ → 要確認はガイドリーダーが電話で確認',
    '- 当日の体調は集合時にチェック',
    '',
    '## 名簿（CSV）',
    '',
    '区分,氏名,ふりがな,学年・役職,年齢,性別,泳ぎ',
    '',
    '- 学校からは Excel で作った CSV が届くことが多い',
  ].join('\n');

  for (const [p, t] of Object.entries(PL.files(0))) files[P + p] = t;

  window.FILES = { files, PL };
})();
