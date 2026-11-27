# 制作プロセス デモ — 自主開発（賃貸管理会社向け）賃貸管理の退去精算システムの開発（日割り家賃・原状回復の負担割合・敷金精算）

> 一覧ページ（`/`）と再生ページ（`/watch/sys-rent-settlement`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/sys-rent-settlement/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 8 分 11 秒 です。画面の時刻は 2026/11/02 10:30 から 12:07 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、賃貸管理会社の退去の精算（立会いの結果から敷金精算書まで）を作る Laravel のシステムの **核心部分** を再生します。
管理会社（サンプル住宅管理）・物件（サンプルハイツ北町・みほん台コーポ）・入居者・金額などのデータは **すべて架空** です（名前は Web で検索し、同じ名前の実在の会社・物件が見つからないことを確かめました）。

**要件・テーブル設計 → 日割り家賃 → 原状回復の負担割合 → 管理画面と敷金精算 → 精算書 PDF**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクト**：Laravel 13.44（`composer create-project laravel/laravel`）に、このプロジェクトのコードを足したもの。足したコードは `tools/snapshots/sys-rent-settlement/project/`（完成形）、
    動画の途中の状態（3 つのミスが残っている状態から順に直す）は `stages.js` が作ります。VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です
    （動画の最初に 2 か所だけある `// TODO` の行は、入力するコードを書く前の状態です）。
  - **PHP は WebAssembly 版だけ**：PHP 8.4.27 を @php-wasm/node（EC-CUBE の動画と同じランナー、`../eccube-local/runner`）で動かしています。php.exe などネイティブの PHP は使っていません。
    `vendor/` も、Composer 2.11.3（公式の composer.phar、SHA-256 を照合）を php-wasm の中で動かして入れたものです（Packagist・GitHub への通信は php-wasm のネットワーク機能、zip の展開は PHP の zip 拡張）。
    ターミナルの `php` は、作業フォルダーの `bin/php.cmd`（php-wasm を呼ぶだけのコマンド）で、このコマンドの PATH にだけ入れています。
  - **ターミナルの出力**：`php -v`・`php artisan migrate:fresh --seed`・`php vendor/bin/pest`（日割り・負担割合・全部）の出力は、各段階のコードで実際に実行した結果です
    （`js/runs.js`、`tools/snapshots/sys-rent-settlement/capture.js`。色も実際の出力のまま）。テストの所要時間（最初のテストが数秒かかるなど）も WebAssembly で動かした実際の値です。
  - **アプリの画面**：退去一覧・精算の画面（原状回復の項目・敷金の精算）と、立会いの項目の入力（フォームの送信）は、動いているアプリを Chrome（ヘッドレス）で操作し、
    その時点の DOM と CSS を取り込んだものです（`js/site-snapshot.js`）。データベースは SQLite（`database/database.sqlite`、テストはメモリー上の SQLite）。
  - **精算書 PDF**：アプリが dompdf 3.1.6 で作った PDF（`assets/pdf/seisan-C-2020-011.pdf`）を、Chrome の PDF ビューアーで開いた画面を撮ったものです。日本語フォントは BIZ UDPゴシック（モリサワ、SIL Open Font License 1.1）で、使う文字だけを埋め込んでいます。
  - 使ったもの：Laravel 13.44.1・PHP 8.4.27（@php-wasm/node 3.1.65）・Pest 4.7.8（PHPUnit 12.5）・dompdf 3.1.6・Carbon 3・SQLite・Composer 2.11.3・Node.js 22（HTTP サーバーと取り込み）・Chrome。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。ターミナルの名前（powershell・serve）と、作業フォルダーのパス（実際の作業フォルダーを `C:\dev\moveout-settlement` と表示）。
  - **`php artisan serve` の画面**：PHP の組み込みの Web サーバー（`artisan serve` が起動するもの）は WebAssembly では動かないため、アプリは php-wasm のリクエストハンドラーを Node.js の HTTP サーバー（127.0.0.1:4700）で配信しました。
    ターミナルの `php artisan serve` の表示は、その HTTP サーバーが実際に受けたリクエスト（パスと処理時間）を、artisan serve と同じ行の形式（Laravel の `ServeCommand` の書式）で出したもので、行の日時は動画の時計にそろえています。
  - **テストのコマンド**：`php artisan test` は Pest を子プロセスで起動しますが、php-wasm ではその子プロセスの待ち合わせで止まるため、動画では Pest を直接 `php vendor/bin/pest` で実行しています。
    同じ理由で、`tests/TestCase.php` で `$mockConsoleOutput = false` にして、RefreshDatabase・`seed()` の artisan をその場で呼んでいます（Laravel の `PendingCommand` はデストラクタで実行され、php-wasm の非同期処理がそこで動かないため。コメントに明記）。
  - php-wasm 自身が出すファイルロックの通知（`lockWholeFile: …`、PHP の出力ではない行）は、ターミナルの表示から除きました。
  - 項目の入力欄の選択リスト（部位・原因）が開いた状態は出していません（選んだ後の状態だけ）。入力欄への入力の途中経過も、入力後は取り込んだ状態そのものに切り替えています。
  - アプリの「今日」（画面右上の日付・精算書の発行日）は、`.env` の `APP_TODAY=2026-11-02`（`config/settlement.php`）で動画の日付にそろえています。

## 計算のルール（このシステムの決め方）

- **日割り家賃**：家賃と共益費は前払い。退去月は 1 日から退去日まで（退去日を含む）を、契約ごとに「月の実日数（28〜31 日）」か「30 日」で割り（30 日の契約では 31 日目を数えない）、1 円未満は切り捨て。前払いの 1 か月分との差額を返金します。
- **原状回復**：国土交通省「原状回復をめぐるトラブルとガイドライン（再改訂版）」（平成 23 年 8 月）の考え方によります。
  - 経年劣化・通常の使用による損耗は貸主の負担（借主は 0 円）。故意・過失による損耗は借主の負担。
  - 耐用年数のある部位（クロス・クッションフロア・カーペット・エアコンは 6 年）は、入居日（または張り替えた日）から退去日までの月数で負担を減らし、耐用年数を過ぎたら残存価値 1 円。
    月数の 1 か月に満たない端数は切り上げ（借主に有利な側）。ガイドラインは端数の扱いを定めていないため、これはこのシステムの決め方です。
  - 畳表・襖紙・障子紙・フローリングの部分補修は経過年数を考慮しない。特約（ハウスクリーニング）は契約で合意した額。
  - ガイドラインの考え方を計算に取り入れたもので、個々の契約・特約の有効性や、ガイドラインのすべての項目（負担の範囲の単位など）を判断するものではありません。
- **敷金の精算**：敷金 ＋ 家賃の返金 − 借主の負担 − 消費税。住居の家賃・共益費は非課税、工事費は消費税 10%（1 円未満切り捨て）。敷金で足りないときは「追加請求額」として出します。

## ミスと修正（実際にテスト・画面で見つかったもの）

| # | 見つかった場所 | 内容 | 修正 |
| --- | --- | --- | --- |
| 1 | Pest（日割り） | 2 月 14 日退去が 14/30、1 月 31 日退去が 31/30 で家賃を超えた（月の日数を `now()->daysInMonth`＝今日の 11 月の 30 日で数えていた） | 退去する月の日数 `$moveOut->daysInMonth` |
| 2 | Pest（負担割合） | 入居 3 年 9 か月と 21 日のクロスが 46 か月ではなく 36 か月の扱い（`(int) diffInYears` で年に切り捨て）→ 借主の負担 24,000 円（正しくは 17,333 円） | 月数で数え、1 か月未満は切り上げ |
| 3 | 管理画面（105 号室） | 敷金 54,000 円で足りないのに「返還額 -44,251 円」 | 結果に `refund()`・`charge()`、画面と精算書の共通の行で「追加請求額 44,251 円」、Feature テストを追加 |

## ぼかし（編集でかけたもの）

| 箇所 | 内容 |
| --- | --- |
| 管理画面の入居者名 | 退去一覧・精算の画面の入居者の名前（架空の名前ですが、個人名に見えるため） |
| 精算書 PDF の宛名 | PDF の「〇〇 様」の行 |

アドレスバーは開発中の `127.0.0.1:4700` だけで、公開サイトのアドレスは出てきません。入居者の電話番号はデータにありますが（架空の 090-0000-xxxx）、画面には出していません。

## 録画の手順

1. `npm run dev` で一覧ページを開き、「賃貸管理の退去精算システムの開発（日割り家賃・原状回復の負担割合・敷金精算）」を再生します（または `public/videos/sys-rent-settlement/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

チャプター：0:00 オープニング／0:05 要件・テーブル設計／1:09 日割り家賃／2:08 原状回復の負担割合／3:46 管理画面と敷金精算／7:30 精算書 PDF

## 取り込み直すとき

```
node tools/snapshots/sys-rent-settlement/setup.js       （.env・キー・フォント・package:discover。最初の一度）
node tools/snapshots/sys-rent-settlement/build-files.js （VS Code に出るファイル）
node tools/snapshots/sys-rent-settlement/capture.js     （テスト・画面・PDF を各段階で実際に実行、ポート 4700）
npm run webp -- sys-rent-settlement
```

作業フォルダーは `../movie-work/sys-rent-settlement/`（`moveout-settlement/` が Laravel のプロジェクト、`bin/` が composer.phar と php.cmd、`home/` が Composer のキャッシュ）。
Composer の実行は `node tools/snapshots/sys-rent-settlement/php.js composer …`（php-wasm）。

## ライセンス

- Laravel・Pest・dompdf・Carbon（MIT／LGPL-2.1 の dompdf）、Composer（MIT）、@php-wasm/node（GPL-2.0-or-later、実行に使っただけで配布物には含みません）。
- BIZ UDPゴシック：SIL Open Font License 1.1（`storage/fonts/OFL.txt`）。PDF に埋め込んだのは使った文字だけです。
- データはすべて架空で、外部のデータセットは使っていません。
