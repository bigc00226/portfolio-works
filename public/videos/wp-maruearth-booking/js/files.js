/*
 * The project folder the video opens in VS Code (C:\dev\maru-booking): the requirements (the tours, times, prices and
 * the cancellation rules as published on the live site's ツアーメニュー page), the Airtable / Make design notes, and the
 * plugin maru-booking (js/plugin-src.js — stage 1, as first written; the video fixes it to stage 2).
 */
(function () {
  'use strict';
  const P = window.MARU_PLUGIN;
  const REQ = [
    '# maru earth 予約・参加者管理システム',
    '',
    '## 目的',
    '- 予約フォーム（ツアー予約・MW WP Form）の申込みを、手入力なしで予約台帳（Airtable）へ',
    '- 定員・空席をリアルタイムに管理し、二重予約・定員超過を防ぐ',
    '- 予約確認メール・キャンセル料用のカード登録（Stripe）・参加者全員の安全問診（Tally）を自動で',
    '',
    '## ツアーと時間帯（公式サイト「ツアーメニュー」）',
    '| ツアー | 時間帯 | 大人（中学生以上） | 子ども（小学生以下） |',
    '| --- | --- | --- | --- |',
    '| SUP & シュノーケル | 午前 10:00〜12:30 / 午後 13:00〜15:30 | 8,800円 | 6,600円 |',
    '| SUP | サンライズ 6:00〜 / サンセット 17:00〜（GW・夏季） | 6,500円 | 4,500円 |',
    '| カヤック & シュノーケル | 午前 / 午後 | 8,800円 | 6,600円 |',
    '| ビーチエントリーシュノーケル | 午前 / 午後 | 6,500円 | 4,500円 |',
    '| SUP or カヤックのみ | 午前 / 午後 | 6,500円 | 4,500円 |',
    '',
    '## 参加条件（フォームの必須項目）',
    '- 人数（男性・女性・お子様）、参加者全員の年齢・足のサイズ（マリンシューズ・フィン）',
    '- 言語対応、シュノーケル経験、60歳以上・体重75kg以上の方の有無',
    '',
    '## キャンセル（公式サイトの規定）',
    '- 前日：ご予約料金の 50％ ／ 当日・無断キャンセル：100％',
    '- 支払いは現地（現金・PayPay・カード）。キャンセル料のためにカードだけ事前登録（Stripe）',
  ].join('\n');
  const AIRTABLE = [
    '# Airtable：maru earth 予約管理',
    '',
    '## ツアー枠（日付 × ツアー × 時間帯）',
    '- 定員：ガイドと機材の数から（SUP & シュノーケル 8 名 など）',
    '- 予約人数：ロールアップ（予約 › 人数 の合計）',
    '- 残席：数式 {定員} - {予約人数}',
    '',
    '## 予約',
    '- 予約番号（自動）・ツアー枠（リンク）・代表者・メール・人数・料金',
    '- ステータス：仮予約 / 確定 / キャンセル',
    '- カード登録（Stripe）・安全問診（参加者の回答数）・キャンセル料',
    '',
    '## 参加者（予約ごとに人数分）',
    '- 年齢・区分（大人 / 子ども）・足のサイズ・安全問診（Tally の回答）',
  ].join('\n');
  const MAKE = [
    '# Make：予約の自動登録',
    '',
    '1. Webhooks › Custom webhook（WordPress から予約データ）',
    '2. Airtable › Search Records：ツアー枠（日付 × ツアー）の残席',
    '3. Router：残席 ≥ 人数 → 登録 ／ 満席 → お詫びのメール',
    '4. Airtable › Create a Record：予約（ステータス：仮予約）',
    '5. Iterator：参加者（年齢・足のサイズ）',
    '6. Airtable › Create a Record：参加者',
    '7. Stripe › Create a Checkout Session（mode: setup：カード登録）',
    '8. Gmail › Send an Email：予約確認（カード登録・安全問診の URL・LINE 友だち追加）',
  ].join('\n');
  const README = [
    '# maru-booking',
    '',
    'maru earth のツアー予約フォーム（MW WP Form「ツアー予約」）と、Airtable・Make の連携プラグイン。',
    '',
    '- 残席チェック：MW WP Form のバリデーションルール（inc/class-seats-rule.php）',
    '- 送信後の予約データ → Make の Webhook（inc/send.php）',
    '- 設定 › maru earth 予約連携（inc/settings.php）',
  ].join('\n');
  const files = { 'README.md': README, 'docs/requirements.md': REQ, 'docs/airtable.md': AIRTABLE, 'docs/make-scenario.md': MAKE };
  for (const [p, t] of Object.entries(P.files(1))) files[p] = t;
  // the rule as the video finds it: the check itself (4 lines after the people count) is typed in the video
  const RULE_PATH = 'inc/class-seats-rule.php';
  const lines = files[RULE_PATH].split('\n');
  const at = lines.findIndex((l) => l.includes('$people = '));
  const TYPED = lines.splice(at + 1, 4);
  files[RULE_PATH] = lines.join('\n');
  window.FILES = { files, REQ, AIRTABLE, MAKE, PLUGIN: P, RULE_PATH, TYPED, RULE_FULL: P.files(1)[RULE_PATH], RULE_FIXED: P.files(2)[RULE_PATH] };
})();
