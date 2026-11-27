# モバイルアプリ開発プロセス デモ — サンプル美術館 音声ガイド（美術館の音声ガイド PWA・オフライン再生・多言語・更新の配信）

> 一覧ページ（`/`）と再生ページ（`/watch/app-museum-guide`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/app-museum-guide/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME・通知）で、長さは 8 分 28 秒です（制作工程の一部を収録）。

**自主開発**のプロジェクトです（実在の依頼主・美術館・サイトはありません）。美術館の来館者が自分のスマホで聞く音声ガイドを、
アプリストアを使わない PWA（SvelteKit とサービスワーカー）で作る工程の一部です。美術館「サンプル美術館」・作品 6 点・解説文は**すべて架空**で、
作品の画像はスクリプトで描いた仮の絵です（実在の作品・作家はありません）。「サンプル美術館」は、同じ名前の美術館がないことを検索で確かめてから使っています。

画面の日付は 2026/11/06（金）16:55〜（途中でカット）。

## 最初に確認していただきたいこと（本物と再現）

| 画面 | 本物 / 再現 | 内容 |
| --- | --- | --- |
| コード（VS Code） | **本物** | 実際に書いて動かしたプロジェクト（作業フォルダ `C:/Users/Administrator/Documents/movie-work/app-museum-guide/museum-guide`、動画では `C:\dev\museum-guide`）。SvelteKit 2.70（Svelte 5.57・adapter-static）、サービスワーカー（`src/service-worker.ts`）、Range の応答（`src/lib/sw/range.ts`）、古い版の削除（`src/lib/sw/caches.ts`）、プレーヤー（`src/lib/Player.svelte`）、テスト。動画で入力したあとの内容は、再生のたびにプロジェクトのファイルと 1 文字ずつ照合しています（`npm run verify` が報告）。修正前の版（Range に 200 を返すサービスワーカー・古い版を消さない activate・後片付けのないプレーヤー）も、実際に動かした版です |
| ターミナル：`npm run build`・`npm run preview`・`npm test`（Vitest）・`npx playwright test`・`npm run audio -- 6`・`git` | **本物** | 実行したときの出力そのまま（`js/outputs.js`）。Playwright はシステムの Google Chrome（`channel: 'chrome'`）で、本番と同じビルドをスマホの大きさで開いて実行。二重再生（鳴っている音声 2）・シークできる範囲 0 秒の失敗も実際の出力です。置き換えたのは、パス（作業フォルダ → `C:\dev\museum-guide`、`npm run audio` のログに出る一時フォルダの利用者名 → `dev`）・ポート（この PC では 4760 / 4761 番 → コードの既定の 4173 / 4174）・Vitest が表示する開始時刻（実行した時刻 → 動画の時刻）だけです |
| アプリの画面（エミュレーターの中） | **本物** | ビルドした PWA を `vite preview` で配信し、ヘッドレス Chrome でスマホの大きさ（Chrome の中は 412×803、ホーム画面から開いたあとは 412×859）に開いて実際に操作した画面（`js/app-snapshot.js`、`tools/snapshots/app-museum-guide/capture.mjs` → `tools/mobile/capture.js`）。テンキー・再生・言語の切り替え・「オフライン用に保存」・「続きから」・シーク・「更新」・保存データの一覧は、取り込みのときに実際にクリックして、アプリとサービスワーカーが処理した結果です（再生位置・保存データの大きさ・版の名前もそのとき表示されたもの） |
| 電波なし（機内モード） | 再現（アプリの動きは本物） | ステータスバーの飛行機は再現。取り込みでは配信のサーバーを止め、ページのネットワークもオフライン（DevTools と同じ設定）にして、サービスワーカーが保存したデータだけで動かしています |
| 新しい版の配信 | **本物** | ビルドし直して配信のサーバーを起動し直すと、アプリ自身の確認（画面の移動・アプリに戻ったとき）で新しいサービスワーカーが入り、「新しい内容があります」が出ます（取り込みでは、アプリに戻ったことを visibilitychange のイベントで伝えています） |
| ホーム画面に追加 | 一部本物 | Chrome がインストールできると判断して出す `beforeinstallprompt` と、インストールの条件（Chrome の検査でエラーなし）は本物で、アプリの「ホーム画面に追加」ボタンはそのとき表示されたもの。Chrome のインストールの画面・ホーム画面・スプラッシュは再現です。ホーム画面から開いたあとの画面は、同じプロファイルのタブを全画面の大きさで開いて取り込みました（インストール済みのアプリには Chrome が出さない `beforeinstallprompt` を、そのタブでは止めています） |
| 音声 | **本物**（合成） | 解説文から Kokoro-82M（`onnx-community/Kokoro-82M-v1.0-ONNX`・q8、Apache-2.0）でこの PC の中で合成した MP3（24 kHz・モノラル・48 kbps、lamejs）。音素は、英語・中国語が misaki（Apache-2.0）の EspeakG2P / ZHG2P、日本語が MeCab（fugashi + unidic-lite）の発音を `g2p-ja.mjs`（misaki の対応表の移植）で変換。声は jf_alpha・af_heart・zf_xiaobei。合成は transformers.js をヘッドレス Chrome の WebAssembly で（`ai-call-summary` と同じ方法）。動画には音は入っていません |
| Android エミュレーターの枠・Chrome のツールバー・ステータスバー | 再現 | Android SDK のエミュレーターはこの PC にありません。アドレス欄の `localhost:4173` は取り込んだページのアドレス（ポートは表示を置き換え） |
| Windows・VS Code の枠、時計 | 再現 | ほかの動画と同じ。アプリの版の名前（ビルドした日時）は、ビルドのときに `BUILD_TIME` で動画の時刻にしています |

- git のコミットの作者は `dev`（`dev@example.invalid`）で、日時は動画の日に合わせています（取り込み用の作業リポジトリ）。
- 作業フォルダだけに npm でインストールしました（Vite 8 の rolldown など、ネイティブのバイナリを含むパッケージもそこだけ。2026-11-27 に許可された範囲）。Python（3.12.16・`movie-work/toolchains`）の仮想環境は `movie-work/app-museum-guide/.venv`（misaki・fugashi・unidic-lite・phonemizer-fork・espeakng-loader）。
- バージョン：Node.js 22.23.3、SvelteKit 2.70.3・Svelte 5.57.3・@sveltejs/adapter-static 3.0.10・Vite 8.3.5・TypeScript 6.0.3・svelte-check 4.7.8・Vitest 5.1.0・Playwright 1.64.1（動画の日より前に公開された版を固定）、Python 3.12.16・misaki 0.9.4・fugashi 1.5.2・unidic-lite 1.0.8、Google Chrome（この PC のもの）。
- Playwright のファイルの指定は `guide.spec`・`offline.spec`（`guide` だけだとフォルダ名 museum-guide にも当たり、全部のテストが動くため）。

## ぼかし（編集でかけたもの）

ありません（人の名前・連絡先は出てきません。アドレスは開発環境の localhost だけです）。

## 再生される内容

| STEP | 内容 | ミスと修正 |
| --- | --- | --- |
| 1 | 仕様（`docs/spec.md`：アプリストアを使わない PWA・館内は電波が弱いのでオフライン・3 か国語・「続きから」・更新はボタンで切り替え）。展示データ・Kokoro で合成した音声・プレーヤーはできている | |
| 2 | サービスワーカー（`src/service-worker.ts`）：アプリ本体は版ごとのキャッシュ（`app-<ビルドした日時>`）にまとめて保存、`SKIP_WAITING` で新しい版に切り替え、音声は聞いたときに保存（`<audio>` の Range の 206 は保存できないので、ファイル全体を取り直す）→ `npm run build`・`npm run preview` → エミュレーターの Chrome で開く・保存データ（アプリ本体 37 件・0.2 MB） | |
| 3 | 展示番号 3 →「聞く」→ 再生 → English に切り替え → 切り替えのテスト（Playwright） | **二重再生**：言語を切り替えると前の言語の音声が止まらず、鳴っている音声が 2 つ — `$effect` で `new Audio()` するが後片付け（return）がない → 前の音声を止める → 1 passed → 配信し直すと「New content is available」→ Update → 中文・日本語 → 展示 3 を 0:32 まで聞いて一時停止 |
| 4 | 「オフライン用に保存」（日本語 5 件）→ 機内モードで展示 3 の「続きから 0:32」 | **続きから**：0:00 から再生される — `<audio>` は Range（bytes=…）で読むのに、保存したファイル全体（200・Accept-Ranges なし）を返していたので、Chrome はシークできない（シークできる範囲 0〜0 秒）→ `rangeResponse()`（206・Content-Range・Accept-Ranges）と Vitest → Playwright のオフラインのテストも成功 → エミュレーターでも：更新 → 電波なしでシーク（0:32 から再生）・「続きから 0:34」→ 0:36 |
| 5 | ホーム画面に追加（`beforeinstallprompt` → Chrome のインストール → ホーム画面のアイコン → スプラッシュ → ツールバーのない画面）→ 更新の配信：あすからの特別展示 No.6 の解説を追加して `npm run audio -- 6`（3 か国語）→ ビルド → アプリに戻ると「新しい内容があります」→ 更新 → 一覧に No.6 | **古い版**：保存データに古い版のアプリ本体が残る（更新のたびに増える）— activate で何も消していなかった → `staleCaches()`（古い版のアプリ本体だけを消し、保存した音声は残す）と Vitest → ビルド → 更新 → いまの版と音声だけ |
| 6 | 単体テスト（Vitest）・Playwright をすべて実行 → コミット | |

ミスが起きると字幕が赤い「⚠」表示になり、該当箇所に赤い枠が出ます。修正すると緑の「✓ 修正」に変わります。

## データ・ライセンス

| もの | 内容 |
| --- | --- |
| 美術館・作品・解説 | すべて架空（解説文 6 点 × 3 か国語は自作）。作品の画像は `make-art.mjs`（作業フォルダ）が SVG で描いた仮の絵（実在の作品の画像は使っていません） |
| 音声 | Kokoro-82M v1.0（Apache-2.0）・声 jf_alpha / af_heart / zf_xiaobei（Apache-2.0）で合成。misaki（Apache-2.0）、jieba・pypinyin（MIT）、espeak-ng（GPL-3.0、合成のツールとしてだけ使用）、fugashi（MIT）・unidic-lite（BSD）、transformers.js（Apache-2.0）・onnxruntime-web（MIT）、lamejs（LGPL-3.0、MP3 への変換） |
| フォント | 動画の中の画面は Noto Sans JP / SC・Roboto（Google Fonts、OFL） |

## キー操作・URL パラメータ

ほかの動画と同じです（Space 再生 / 一時停止、← / → 5 秒、R 最初から、C 字幕、H ヒント。`?t=秒`・`?from=シーン`・`?speed=1.3`・`?captions=0`・`?autoplay=1`）。

シーン番号：0 イントロ / 1 仕様の確認 / 2 サービスワーカー / 3 展示番号と 3 か国語 / 4 オフラインで続きから / 5 インストールと更新の配信 / 6 テスト・コミット

## 作り直すとき

- プロジェクト：`C:/Users/Administrator/Documents/movie-work/app-museum-guide/`（`museum-guide/` が動画のプロジェクト、`models/`・`vendor/` が Kokoro のモデルと transformers.js、`.venv/` が音素の Python、`harness/` が取り込みの最終版の控え・No.6 の音声の合成ログ、`node_modules/` は作業フォルダだけ）。音声：`npm run audio`（環境変数 `PYTHON`・`KOKORO_DIR`）。
- 取り込み：`node tools/snapshots/app-museum-guide/capture.mjs`（修正前の版を書き込んで、ビルド・配信・Playwright・Vitest・アプリの操作と撮影・git のコミットまで。最後に最終版へ戻します）→ `npm run webp -- app-museum-guide`。
- 確認：`npm run verify -- app-museum-guide`・`npm run check -- app-museum-guide`・`npm run pointer -- app-museum-guide`・`npm run timeline -- app-museum-guide`。
- 共通部品：エミュレーターの枠と取り込んだ画面の表示は `public/shared/mobile/`（変更なし）。Chrome のツールバー・インストールの画面・ホーム画面はこの動画の `js/scenario.js`（`CH`）と `css/video.css`。コードエディターの Svelte の色分けは `public/shared/kit/kit.js`、Svelte のファイルのアイコンは `public/shared/vscode.js` に追加しました。
