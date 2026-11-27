# 制作プロセス デモ — 自主開発（卸売業・メーカーの受注部門向け）BtoB 受発注データ連携バッチの開発（取引先ごとの CSV・固定長・再実行）

> 一覧ページ（`/`）と再生ページ（`/watch/sys-edi-batch`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/sys-edi-batch/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 7 分 45 秒です。画面の時刻は 2026/11/05 07:00 から 09:18 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、取引先から届く発注データを受注明細に取り込むバッチ（Spring Boot ＋ Spring Batch ＋ PostgreSQL）の **核心部分** を再生します。
取引先（みほんマート・サンプルホームセンター）・納品先の店・商品・発注は **すべて架空** です（実在の会社・店とは関係ありません。取引先の名前は Web で検索して、同じ名前の実在の会社・店がないことを確かめました）。

**要件・データ設計 → CSV の取込（Spring Batch）→ 固定長（Shift_JIS）の取込 → 失敗からの再実行 → 動作確認**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/sys-edi-batch/project/`（完成形）と、動画の途中の状態（3 つのミスが残っている最初の版から順に直す）を作る `stages.js`。
    VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です（入力し終えると、実際に動かしたその段階のコードと同じになります。再生中に照合しています）。
    プロジェクトのひな形は Spring Initializr（start.spring.io、Spring Boot 4.2.0・Maven・Java 21）で作ったものです（`mvnw` もひな形のまま）。
  - **ターミナルの出力**：`npm run db`・`.\mvnw.cmd test`・`.\mvnw.cmd -q package`・`.\mvnw.cmd spring-boot:run`（管理画面）・`java -jar target\edi-batch.jar import …`・`… calendar 2026-12` の出力は、各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/sys-edi-batch/capture.js`。色も実際の出力のまま）。
  - **管理画面**：ジョブの実行履歴・受信ファイルごとのエラー行・受注明細（Spring MVC ＋ Thymeleaf）は、動いているアプリを Chrome（ヘッドレス）で開き、その時点の DOM と CSS を取り込んだものです（`js/site-snapshot.js`）。件数・状態・重複の表示は、その時点の DB の実際の内容です。
  - **出力ファイル**：取引先に返す受注確認（CSV・固定長）とエラー行のレポートは、取込で実際に書き出されたファイルです。
  - **3 つのミスは本当に起きたもの** です（実行とテストで見つけ、直した後の結果も実際の実行結果）。
    1. **文字数とバイト**：固定長の読み込みに Spring Batch の `FixedLengthTokenizer` を使い、仕様書の桁位置（バイト）をそのまま設定 → 全角のある行はどれも 128 文字より短く、`IncorrectLineLengthException: Line is shorter than max range 128`。20 行でエラー行の上限を超えてジョブが失敗 → 行をその文字コードでバイトにして、バイトの位置で切り分ける `ByteFixedLengthTokenizer` を作った。
    2. **Shift_JIS と MS932**：仕様書の「Shift_JIS」のとおり Java の `Shift_JIS` で読むと、品名の「①」が「?@」に化け、「～」が別の文字（U+301C 波ダッシュ。Windows で入力する「～」は U+FF5E）になった（仕様書に付いてきたサンプル 3 行のテストで発見）→ 相手の Windows のシステムが書く MS932（`Windows-31J`）で読む。① は 2 文字に化けたのでバイト数は変わらず、ほかの項目の桁はずれませんでした。
    3. **再実行で二重の登録**：12 月の営業日カレンダーが未登録で止まった取込（200 行目まではコミット済み）を、カレンダーを登録してからもう一度実行すると、止まったところからではなく 1 行目から読み直し、受注明細が 456 行（258 行のはず。198 行が二重）に。ジョブのパラメーターに実行時刻を入れていて、毎回別のジョブ（JobInstance）になっていた → ファイルの SHA-256 でジョブを見分ける（失敗したジョブは続きから・完了したファイルは「取込済み」）、DB に一意キー（同じ取引先の発注番号・行番号）を追加し、重複した行はエラー行（E06）に。再発防止のテスト（150 行のうち 100 行でコミットして止まる → もう一度 → 150 行ちょうど）は、直す前は 250 行でした。
  - 使ったもの：Spring Boot 4.2.0・Spring Batch 6.1.0・Spring Framework 7.1.0・Flyway 12.11・Thymeleaf 3.1.7・HikariCP 7.1・PostgreSQL JDBC 42.7.14・JUnit 6.1（Jupiter）・spring-batch-test・Eclipse Temurin JDK 21.0.13・Maven 3.10.2（プロジェクトの `mvnw` で取得）・PGlite 0.6.0（WebAssembly の PostgreSQL、`PostgreSQL 19.0` と名乗る）・pglite-server（@electric-sql/pglite-socket 0.3.0）・Node.js 22.23（pglite-server を動かすため）。JDK と Maven は `movie-work/toolchains` の公式アーカイブです。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。VS Code の Java・Properties の色分け、Java・Maven のファイルのアイコン、フォルダーの「コンパクト表示」（`java\com\example\edi`）は共通の部品・この動画の部品で再現したものです。
  - Shift_JIS のファイル（`JUC1105A.DAT` など）は、VS Code で「エンコード付きで再度開く：Shift JIS」をした表示です。
  - ターミナルの名前（db・powershell・admin）と、作業フォルダーのパス（実際の作業フォルダーを `C:\dev\edi-batch` と表示）。
  - **時刻**：取り込みは動画の日より後に実行したため、各コマンドの出力の時刻（ログの時刻・Maven の「Finished at」・最初の版のジョブのパラメーター `run.at`）と、Spring Batch が DB に記録した実行の時刻（管理画面の開始・終了）は、そのコマンドの動画の時刻にずらしています（所要時間・順番・件数・状態は実行のまま）。
  - **表示していない指定**：取り込みでは、メモリを抑えるため `java -Xmx384m`・`MAVEN_OPTS=-Xmx512m`・管理画面の JVM に `-Xmx256m` を、色つきの出力を記録するため Maven に `-Dstyle.color=always`・Spring に `SPRING_OUTPUT_ANSI_ENABLED=ALWAYS` を指定しています（画面のコマンドには出していません）。
  - **サーバーの止め方・起動し直し**：動画では Ctrl+C、↑ Enter で操作していますが、取り込みではプロセスを止めて起動し直しました。5 章の開発用 DB の作り直し（`Remove-Item` と `npm run db`）も、取り込みでは同じことをスクリプトで行いました。
  - 時間のかかるコマンド（Maven のビルド・テスト）の待ち時間は短くしています（出力そのものは実行時のまま）。
  - 新しいファイル（`ByteFixedLengthTokenizer.java`・`T0027LayoutTest.java`・`RestartTest.java`）はカットの後に現れます。`import` の行は、VS Code の Java 拡張が補完のときに追加するのと同じように一度に入ります。3 つ目の修正のうち `ImportJobConfig.java`（重複キーの行を飛ばす）と `ErrorRowListener.java`（E06）の変更も、カットの後に表示しています（内容は実際に動かしたコードと同じ）。

## ぼかし（編集でかけたもの）

ありません。人の名前・電話番号・メールアドレスはデータにありません（納品先は「みほんマート 北町店」のような架空の店名だけ）。アドレスバーは開発中の `localhost:4720`（管理画面）だけです。

## データについて

- 取引先 2 社・納品先の店・商品 12 点・取引先品番・価格・リードタイムは、このデモのための架空のものです（`db/migration/V2__master.sql`）。
- **JAN コード** は、GS1 が例示用に予約している 952 で始まる番号で作り、チェックデジットを正しく計算したものです（実在の商品の番号とは重なりません。GS1 Style Guide「GS1 prefix 952 for examples」）。1 行だけ、わざとチェックデジットを違えています（E01）。
- 取引先のファイル（`inbox/`）と、テスト用のサンプル（`src/test/resources/samples/`）は、`tools/snapshots/sys-edi-batch/MakeSamples.java`（JDK のソースファイル実行）で、決まった乱数の種から作った架空の発注です。固定長は MS932（Windows-31J）で 1 行 128 バイト・CRLF。わざと入れたエラー行（品番が変換表にない・納品日に間に合わない）と、12 月の納品日（8:00 便の 229 行目から）も、このスクリプトで決めています。
- 営業日カレンダーの休みは、土日・文化の日（11/3）・勤労感謝の日（11/23）・年末年始の休業（設定 `edi.calendar.closed-days`）です。リードタイムは「受注日の翌営業日から数える」このデモの決め方です。
- 受注確認ファイル・エラー行のレポートの形式は、このデモの決めたものです（実在の EDI の標準の形式ではありません）。

## 開発用の DB（pglite-server）と JDBC について

- この PC には PostgreSQL を入れていないため、PGlite（WebAssembly の PostgreSQL）を pglite-server で PostgreSQL のサーバーとして起動し、Java からは PostgreSQL の JDBC ドライバーで接続しています。pglite-server は **すべての接続を 1 つのセッションで順番に処理** し、トランザクションの途中は、その接続の文だけが通ります。
  - JDBC の URL に `preferQueryMode=simple`（拡張プロトコルを使わず、1 つの文を 1 つのメッセージで送る）と `sslmode=disable`・`gssEncMode=disable` を指定しています（`application.properties`）。本物の PostgreSQL なら不要です。
  - **Flyway** は、既定ではトランザクションの中でロック（`pg_advisory_xact_lock`）を取り、別の接続でマイグレーションを流すため、pglite-server では最初の起動でお互いを待って止まりました（スレッドダンプで確認）→ `spring.flyway.postgresql.transactional-lock=false`（セッション単位のロック）にしています。
  - Flyway は「PostgreSQL 19.0 は検証済みの版（18）より新しい」と警告を出します（PGlite の版。動作には問題ありませんでした）。
  - バッチは 1 つのスレッドで動き、1 つのトランザクションの中の読み書きは同じ接続を使うので、待ち合わせにはなりません。管理画面は参照だけです。
- テスト（`.\mvnw.cmd test`）は、`TestDatabase` がテスト用の pglite-server をメモリ上に（4722〜4729 の空いているポートで）起動し、Flyway で同じテーブルとマスタを作ってから実行します。

## 録画の手順

1. `npm run dev` で一覧ページを開き、「BtoB 受発注データ連携バッチの開発（取引先ごとの CSV・固定長・再実行）」を再生します（または `public/videos/sys-edi-batch/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 要件・データ設計 | VS Code | README と要件（取引先ごとの形式・T0027 の固定長の桁位置（バイト）・確認の内容・エラー行・二重の取込の防止・再開）→ テーブル（`V1__init.sql`）→ 開発用のマスタ（`V2__master.sql`：JAN は 952・営業日カレンダーは 11 月分だけ）→ `npm run db` | |
| 2 CSV の取込（Spring Batch） | VS Code・Chrome | ジョブ（受信の記録 → 1 行ずつ確認して登録・100 行ごとにコミット・エラー行は飛ばして記録・20 行で止める → 受注確認とエラー行のレポート）→ 確認（JAN・品番の変換・営業日で数えるリードタイム）→ CSV の読み方 → `.\mvnw.cmd test`（6 件合格）→ ビルド → 6:40 便の取込（120 行・登録 116 行・エラー行 4 行）→ 受注確認ファイル → 管理画面（実行履歴・エラー行） | |
| 3 固定長（Shift_JIS）の取込 | VS Code | 仕様書の桁位置（バイト）→ 固定長のファイル → 最初の版（`FixedLengthTokenizer`）→ 取込 | **文字数とバイト**：全行が「Line is shorter than max range 128」→ `ByteFixedLengthTokenizer` を入力。**Shift_JIS と MS932**：サンプルのテストで ① が「?@」・～ が 〜 に → MS932 に → 3 件合格 → 取込（60 行・登録 58 行・エラー行 2 行） |
| 4 失敗からの再実行 | VS Code・Chrome | 8:00 便（229 行目から 12 月の納品日）→ 12 月のカレンダーが未登録で止まる（198 行はコミット済み）→ `calendar 2026-12` → もう一度 | **二重の登録**：読込 260 行・管理画面で受注明細 456 行（重複 198 行）→ 原因はジョブのパラメーターの実行時刻 → 再実行のテスト（250 行）→ SHA-256 でジョブを見分ける修正を入力・一意キー（V3）・E06 → 合格 |
| 5 動作確認 | VS Code・Chrome | 開発用の DB を作り直して 3 ファイルを順に取込（V3 も適用）→ 8:00 便はカレンダーが未登録で止まる → 登録 → もう一度：受信の記録を飛ばし 201 行目から 60 行だけ → 同じファイルをもう一度：「取込済みのファイルです（重複）」→ 管理画面（「再開（2 回目）」・258 行ちょうど）→ 受注確認（固定長）・エラー行のレポート → `.\mvnw.cmd test`（10 件合格） | |

チャプター：0:00 オープニング／0:05 要件・データ設計／0:36 CSV の取込（Spring Batch）／1:53 固定長（Shift_JIS）の取込／3:49 失敗からの再実行／6:04 動作確認

### 日本語入力（Microsoft IME と同じ流れ）

修正で入力するコードのコメント（「ただし相手の Windows のシステムが書くのは MS932（Windows-31J）。丸数字や ～ の読み方が Shift_JIS と違う」など）とログのメッセージは、ローマ字入力 → 変換 → 確定の流れで入力しています（`js/scenario.js` の `JA`）。

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。

## アプリと取り込みについて

- `node tools/snapshots/sys-edi-batch/capture.js [作業フォルダー]` で、作業フォルダーのコードを段階ごとに実行し直して `js/runs.js` と `js/site-snapshot.js` を作り直せます（ポート 4720・4721・4722〜4729 を使います。JDK・Maven は `movie-work/toolchains` のもの。時刻をずらすための PostgreSQL のクライアント `pg` は `movie-work/sys-edi-batch/capture-tools/` に入れています）。`node tools/snapshots/sys-edi-batch/build-files.js` で `js/files.js` を、`node tools/snapshots/sys-edi-batch/stages.js <段階> <フォルダー>` でその段階のコードを書き出せます。`java tools/snapshots/sys-edi-batch/MakeSamples.java <フォルダー>` で取引先のファイルを作り直せます。
- 作業フォルダー（既定は `C:/Users/Administrator/Documents/movie-work/sys-edi-batch/edi-batch`）には、pglite-server のための npm のパッケージ（PGlite・pglite-socket）だけを入れています。Maven のライブラリと Maven 本体は toolchains の中（`m2`）に入ります。このリポジトリの package.json・node_modules には何も追加していません。
- 範囲外（このデモでは作っていないもの）：ファイルの受信（EDI のソフト・SFTP）、ジョブのスケジュール（毎朝の起動）、取引先ごとの形式の設定画面（形式はコードで定義）、受注確認の送信、ログイン、本番用の設定。
