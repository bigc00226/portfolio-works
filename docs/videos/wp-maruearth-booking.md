# 制作プロセス デモ — maru earth（座間味島のマリンショップ）WordPress マリンツアー予約・参加者管理システムの構築

> 一覧ページ（`/`）と再生ページ（`/watch/wp-maruearth-booking`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/wp-maruearth-booking/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 30 秒です。画面の時刻は 2026/11/04 15:30 から 17:38 まで（作業の区切りでカット）。

画面録画用のデモページです。座間味島のマリンショップ「maru earth」のツアー予約フォーム（WordPress・MW WP Form）を、
**Airtable の予約台帳・Make の自動連携・Stripe のカード登録・Tally の安全問診** とつなぐ工程の **一部** を再生します（全工程は長いため、要所だけ）。

**予約データの設計（Airtable）→ 残席チェック（WordPress）→ 自動連携（Make）→ テスト予約・参加者 → 確認メール・カード・安全問診 → 空席・二重予約の防止 → キャンセル → 公開サイトの確認**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの**
  - **公開中のサイト**（トップ・ツアーメニュー・ツアー予約）は zamami-maruearth.com の公開ページの DOM と CSS の取り込みです（`js/site-snapshot.js`、`npm run snapshot` と同じ `tools/snapshot-store.js`）。
    お知らせの最新は 2025.04.03 で、動画の日付（11/04）より後のものはありません。
  - **予約フォームの項目**（お名前・フリガナ・電話番号・メール・国籍・ご希望日・ご希望のツアー・到着日とフェリー・出発日とフェリー・宿泊先・人数・言語・経験・参加条件・年齢・足のサイズ）と
    ツアー・時間帯・料金（SUP & シュノーケリング 午前／午後 大人 8,800円・子ども 6,600円 など）、キャンセル規定（前日 50％・当日 100％）は公開ページのものです。
    公開中のフォームは **MW WP Form（フォームキー mw-wp-form-747）** です。
  - **WordPress の管理画面はすべて本物**（WordPress Playground・WordPress 7.1.5・MW WP Form 5.1.9）：プラグイン一覧、フォーム「ツアー予約」の編集画面（ID 747・公開フォームと同じ項目）、
    バリデーションルール tourmenu の「残席チェック（Airtable）」、更新後の画面、設定 › maru earth 予約連携（保存前・「設定を保存しました。」）。
  - **独自プラグイン「maru earth 予約連携」**（`js/plugin-src.js`）は、VS Code に出るソースと同じものを Playground に入れて有効化しています。
    「残席チェック（Airtable）」は MW WP Form の `MW_WP_Form_Abstract_Validation_Rule` を継承したルールで、`mwform_validation_rules` で登録されたものを MW WP Form 自身がルールの一覧に出しています。
- **再現したもの（本物ではないもの）**
  - **Airtable・Make・Stripe・Tally・Gmail・LINE**：どれもログインが必要なため、画面は再現です（タブのファビコンは各サービスの本物：`assets/brand/`、取得元は `assets/brand/sources.json`）。
    Airtable のベース（ツアー枠・予約・参加者）、Make のシナリオ（Webhook → Search Records → Router → Airtable → Iterator → Stripe → Gmail）、
    Stripe Checkout（テスト環境・セットアップモード・テストカード 4242）、Tally の安全問診、確認メール・キャンセルメールの文面、LINE の紐付けは、すべてデモ用の作りものです。
  - **公開サイトのフォームの入力・確認画面・完了画面・エラー**：公開中の /reservation/ には **送信していません**（申込み・予約・決済は一切していません）。
    入力は取り込んだページの上で行い、確認画面・完了画面・「この回の残りは 5 名です」のエラーは、そのページのマークアップを MW WP Form の画面の形に書き換えた再現です。
  - 予約台帳の既存の予約（ME-1104-0001〜0006）、テスト予約のお名前（宮里 菜々子・比嘉 健太）・電話番号・メール（example.com）・年齢・足のサイズはすべて架空です。
  - 要件のメモ（`docs/requirements.md` など VS Code のプロジェクト）、Make の Webhook の URL・Airtable のベース ID とトークン（でたらめの値）、ターミナルの出力（rsync）、サーバーのパス。
  - 公開中のサイトが実際に Airtable・Make などを使っているかは確認していません。この動画は、ご依頼の仕様どおりに組んだらどう進めるかの **工程の再現** です。

## ぼかし（編集でかけたもの）

| 箇所 | 内容 |
| --- | --- |
| アドレスバー | **公開中のサイトのアドレスはすべてぼかし**（zamami-maruearth.com のホストとパス、WordPress の管理画面のアドレスも）。Airtable・Make・Stripe・Tally のアドレスはそのまま |
| ページ・設定の中のサイトのリンク | 管理画面・メールの本文・ファイルの中に出る zamami-maruearth.com（`MARU.blurLinks`：テキストと入力欄）、確認メールのサイトへのリンク |
| 個人情報 | テスト予約のお名前・電話番号・メールアドレス（入力中も）、受信トレイの差出人・宛先のアドレス |
| 鍵・URL | Airtable のトークン（パスワード欄・貼り付け中も）、Make の Webhook の URL（設定欄） |

## 録画の手順

1. `npm run dev` で一覧ページを開き、「maru earth WordPress マリンツアー予約・参加者管理システムの構築」を再生します（または `public/videos/wp-maruearth-booking/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 予約データの設計（Airtable） | VS Code・Chrome（Airtable） | 要件（自動登録・定員と空席・二重予約の防止・参加条件・キャンセル規定）→ ベース「maru earth 予約管理」：ツアー枠（定員・予約人数のロールアップ・残席の数式 `{定員} - {予約人数}` を IME で入力）、予約、参加者 | |
| 2 残席チェック（WordPress） | VS Code・Chrome（管理画面） | プラグインの `maru-booking.php` → ルール `inc/class-seats-rule.php` を入力 → `inc/airtable.php`（残席・60 秒キャッシュ）・`inc/send.php`（Webhook へ）→ プラグイン一覧 → MW WP Form › ツアー予約 › tourmenu に「残席チェック（Airtable）」→ 更新 | |
| 3 自動連携（Make） | Chrome（Make・管理画面） | シナリオ「予約の自動登録」：Webhook → Search Records → Router（空席あり／満席）→ Stripe（Checkout・setup）→ Gmail → Webhook の URL を設定 › maru earth 予約連携へ、ベース ID とトークン（ぼかし）→ 保存 → シナリオ ON | |
| 4 テスト予約・参加者 | Chrome（公開サイト・Make・Airtable） | /reservation/ で 11/14 SUP & シュノーケリング 午前・大人 2・子ども 1 → 確認画面（残席チェック通過）→ 完了 → Make が実行 → Webhook のバンドル | **参加者が 1 名だけ**：Iterator の配列が `participants[1]`（1 件目だけ）→ `participants[]` に直して Replay → 参加者 3 名・残席 5 |
| 5 確認メール・カード・安全問診 | Chrome（Gmail・Stripe・Tally・Airtable） | 予約確認メール（料金 24,200円）→ Stripe でカード登録（請求なし）→ 予約の「カード登録」✓ → 参加者 1・2 の安全問診（2 は持病あり）→ LINE の紐付け | |
| 6 空席・二重予約の防止 | Chrome・VS Code | 残席 5 の回に 6 名で申込み | **確認画面へ進めてしまう**：人数が「男性 + 女性」でお子様が抜けている → `numberOfKids` を足して保存・本番へ反映（rsync）→ 「この回の残りは 5 名です。」で止まる |
| 7 キャンセル | Chrome（Airtable・Gmail） | 予約変更（ME-1104-0006 を 11/14 カヤック 午後へ：両方の枠の残席が入れ替わる）→ テスト予約をキャンセル（前日 50％ = 12,100円） | **残席が戻らない**：ロールアップがキャンセルの予約も数えている → 条件「ステータスがキャンセルではない」→ 残席 8 → キャンセル受付メール |
| 8 公開サイトの確認 | Chrome（デバイスモード） | トップ → ツアーメニュー → ツアー予約 → スマートフォン（幅 390px） | |

チャプター：0:00 オープニング／0:06 予約データの設計（Airtable）／1:16 残席チェック（WordPress）／2:13 自動連携（Make）／2:59 テスト予約・参加者／4:40 確認メール・カード・安全問診／5:40 空席・二重予約の防止／6:23 キャンセル／6:55 公開サイトの確認

### 日本語入力（Microsoft IME と同じ流れ）

Airtable の数式のフィールド名、テスト予約のお名前（漢字・フリガナ）は、ローマ字入力 → 変換 → 確定の流れで入力しています（`js/scenario.js` の `JA`）。

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。

## WordPress の画面について

- `node tools/snapshots/wp-maruearth-booking/capture-wp.js [スクリーンショットのフォルダー]` → `node tools/webp.js wp-maruearth-booking` で取り込み直せます（WordPress Playground・アカウント不要）。
- テーマはフォルダー名だけ同じ代わりのテーマ（`maru_earth`、管理画面にはページを出しません）。フォームは ID 747 で作り、公開フォームと同じ項目をショートコードで入れています。
- 変更している点（`tools/wp/playground.js` の共通ルール）：Playground のアドレス → サイトのアドレス、取り込んだ日 → 2026-11-04。
  MW WP Form の編集画面の英語（Validation Rule など）はプラグインに日本語訳がないためで、本物のままです。
- MW WP Form が読み込む jQuery UI のスタイルシート（Google の CDN）は、WordPress 7.1 の jQuery UI のバージョンが CDN にないため 404 になります。
  ブラウザは HTML のエラーページをスタイルシートとして使わないので、取り込みでも外しています（`tools/wp/playground.js`）。
- 編集画面の右の列（「公開」の箱）は、スクロールすると下に固定されるため、取り込みは固定された状態です。動画ではページの先頭に戻ったところで元の位置に戻しています。

## 演出であるもの

- 時刻（タスクバーの時計）は作業の区切りで進めています（`Win11.skipTo`：15:52・16:14・16:41・17:03・17:21・17:38）。
- 予約台帳・Make・Stripe・Tally・メールの動きは、テスト予約の操作に合わせて画面を書き換えています（`js/apps.js`）。

## サイトを更新した場合

- 公開サイト：`node tools/snapshot-store.js wp-maruearth-booking` → `node tools/snapshots/wp-maruearth-booking/feed-local.js` → `node tools/webp.js wp-maruearth-booking`（`js/config.js` の `snapshot`）。
- 管理画面：上の `capture-wp.js`。その後 `npm run verify -- wp-maruearth-booking`・`npm run check -- wp-maruearth-booking`・`npm run pointer -- wp-maruearth-booking`。
- トップの Instagram のフィード（Smash Balloon の Instagram Feed）の写真は、サイト自身のコピー（`wp-content/uploads/sb-instagram-feed-images/`）を
  ほかの画像と同じく `assets/site/` に取り込んだもの（WebP）です。プラグインのデータ属性に残る Instagram の CDN のアドレス（期限付き）は `feed-local.js` で消しています。
  再生中に外へ読みに行くのは Google Fonts だけです（ほかの動画と同じ）。フィードの最新の投稿は 2026-10-16 で、動画の日付より後のものはありません。

## ファイル構成

```
public/videos/wp-maruearth-booking/
  index.html
  css/video.css            受信トレイ（Gmail）の見た目
  css/apps.css             Airtable・Make・Stripe・Tally の再現
  js/config.js             動画の設定（手順・公開サイトの取り込み範囲）
  js/plugin-src.js         独自プラグイン「maru earth 予約連携」のソース（VS Code と Playground で同じもの）
  js/files.js              VS Code のプロジェクト（要件・Airtable・Make のメモ）
  js/gmail.js              受信トレイ
  js/apps.js               ファビコン、サイトのアドレスのぼかし（MARU.url / MARU.blurLinks）、Airtable・Make・Stripe・Tally・メール
  js/scenario.js           タイムライン
  js/site-snapshot.js      公開中のサイトの取り込み（自動生成）
  js/wp-snapshot.js        WordPress の画面（自動生成）
  assets/site/ assets/wp/  取り込んだ画像・フォント（WebP）
  assets/brand/            Airtable・Make・Stripe・Tally のファビコン（sources.json に取得元）
tools/snapshots/wp-maruearth-booking/capture-wp.js    WordPress の画面の取り込み
tools/snapshots/wp-maruearth-booking/fetch-brand.js   ファビコンの取得
tools/snapshots/wp-maruearth-booking/feed-local.js    Instagram の CDN のアドレスを取り込みから消す
docs/videos/wp-maruearth-booking.md                   このファイル
```
