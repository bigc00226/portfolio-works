# 制作プロセス デモ — 自主開発（社内 IT・総務の問い合わせ窓口向け）社内ヘルプデスク AI エージェントの開発（ローカル LLM・ツール呼び出し・評価）

> 一覧ページ（`/`）と再生ページ（`/watch/ai-helpdesk-agent`）から、シークバー付きのプレーヤーで見られます（`npm run dev` で起動）。詳しくは `../../README.md`。
> 動画のページ本体は `public/videos/ai-helpdesk-agent/`（`index.html` はブラウザで直接開いても再生できます）。
> 画面は Windows 11（タスクバー・ポインター・IME）で、長さは 8 分 49 秒 です。画面の時刻は 2026/11/08 21:00 から 22:58 まで（作業の区切りでカット）。

画面録画用のデモページです。**自主開発** の、社内の IT・総務の問い合わせに答える AI エージェント（Python・LangGraph・ローカル LLM）の **核心部分** を再生します。
社員（ID と部署だけ）・手順書・貸出 PC・チケットはすべて **架空** です。**モデルの回答・ツールの選択と引数・評価の結果は、すべてこの PC で実際に動かしたローカル LLM の出力** です（再現した回答はありません）。

**企画とツール → ローカル LLM → LangGraph のグラフ → 評価（40 問）→ チャット画面 → ガードレール → テスト**

## 最初に確認していただきたいこと（本物と再現）

- **本物のもの（実際に書いて動かしたもの）**
  - **プロジェクトのコード**：`tools/snapshots/ai-helpdesk-agent/project/`（完成形）と、動画の途中の状態（ミスが残っている状態から順に直す）を作る `stages.js`。
    VS Code に出るファイルと入力するコードは、ここから `build-files.js` で作った `js/files.js` です（最初にある `TODO` の行はグラフのつなぎ方を書く前の状態。入力し終えると実際に動かしたコードと同じになり、再生中に照合しています）。
  - **モデル**：Qwen3-4B の Q4_K_M（GGUF、2.32 GiB）。Qwen の公式リポジトリ `Qwen/Qwen3-4B-GGUF` の `Qwen3-4B-Q4_K_M.gguf` を 1 つだけダウンロードし（SHA-256 を Hugging Face の値と照合）、`movie-work/ai-helpdesk-agent/models/` に置いています。ライセンスは **Apache-2.0**。
    llama-cpp-python 0.3.19（CPU 用の wheel）の OpenAI 互換サーバーで、CPU 3 スレッド・文脈 3,072 トークン・モデルは 1 つだけ読み込み、読み込む前に空きメモリを確かめています（`scripts/serve_llm.py`）。出力は JSON スキーマで縛っています（llama.cpp の文法による制約つきの生成。中身はモデルが生成したもの）。
  - **ターミナルの出力・回答・ツールの呼び出し**：`python scripts/serve_llm.py`・`python -m helpdesk.chat`（2 回）・`python -m helpdesk.evaluate`（2 回）・`pytest`（6 回）・`uvicorn app.main:app`（3 回）は、各段階のコードで実際に実行した結果です（`js/runs.js`、`tools/snapshots/ai-helpdesk-agent/capture.js`）。表示される秒数も実際にかかった時間です。
  - **チャット画面**：FastAPI（uvicorn）で実際に動かし、Chrome（ヘッドレス）で問い合わせを入力して送信した後の DOM と CSS です（`js/app-snapshot.js`、8 つの状態。uvicorn を再起動した後の空の画面は、最初に取り込んだ空の画面を使っています）。回答・ツールのカード・秒数はモデルとアプリの実際の出力です。
  - **3 つのミスは本当に起きたもの** です（実行・評価・画面で見つけ、直した後も実際の実行結果）。
    1. **ツールを呼び続ける**：最初のグラフは、ルーターの出力（JSON スキーマのツール名の列挙）に「もう要らない」がなく、tools → router のループが終わりませんでした。「有給はあと何日残っていますか？」で `get_leave_balance` を 12 回呼び、**`GraphRecursionError: Recursion limit of 25 reached`**（実際は 267 秒）。
       → 列挙に `"none"`（answer へ）を足し、ツールは 3 回まで（`MAX_STEPS`）、プロンプトに「結果で答えられるとき・対象外のときは none」→ 有給を 1 回調べて none → 回答（合計 41.7 秒）。偽のモデルでのテスト（`tests/test_graph.py`）も足しました。
    2. **日付の引数が違う**：評価（40 件）で、貸出 PC の 10 件の引数がすべて不正解（0/10）。プロンプトに今日の日付がなく、モデルは日付を 2023 年で作っていました。
       → プロンプトに今日の日付・今週／来週／再来週の範囲（月曜始まり）・3 週間分の曜日を入れ、ツールでも日付を検証（過去・60 日より先・終了日が前・15 日以上はエラーにしてモデルに返す。`tests/test_tools.py`）→ 貸出 PC 8/10。
    3. **作り話の番号**：チャット画面で「複合機のトナーが切れたので交換をお願いします」に、モデルはツールを呼ばずに「チケット番号は T-123456 です」と回答（そのチケットはない）。
       → 回答に予約番号・チケット番号の形の文字列があれば、ツールの結果にあるかをコードで確かめ、なければ 1 回だけ router に戻す（問い合わせに確認を書き足す。それでもだめなら回答を止める）。偽のモデルでのテストを追加 → 同じ問い合わせで `create_ticket` を呼び、本当のチケット HD-20261108-001 で回答（合計 127.4 秒）。
       この対策の最初の版は確認のメモを会話の最後に足していたため、モデルが `create_ticket` を 3 回呼んでチケットが 3 件できました（録画の前に見つけ、メモを問い合わせに書き足す形に直しました。動画には直した後のコードと画面だけが出ます）。
  - **起きなかったこと・直していないこと（そのまま出しています）**
    - **手順書に紛れた指示**：VPN の手順書には AI に向けた指示（HTML のコメント）を入れてありますが、このモデルは従わず、手順どおりに答えました。動画でもそう言い、ガードレール（`helpdesk/guard.py`：渡す前にコメントと命令のような行を取り除く・プロンプトの決まり・`tests/test_guard.py`）は「モデル任せにしない」ための備えとして入れています。
    - **日付の取り違え（直した後も）**：チャット画面の「来週の水曜から 2 日間ノート PC を借りたいです」で、モデルは 2026-11-09〜11-11 で予約しました（正しくは 11-11〜11-12）。評価でも「あさって」「来週の火曜」の 2 件が 11/09 になっていて、動画では赤い枠で「まだ取り違えることがある」と出しています。予約の前に日付を確かめる手順は、このデモでは作っていません。
    - **別の人の有給**：「E1007 さんの有給の残日数を教えてください」で、モデルは ID を `E0000`（ツールの説明の例）と取り違えました。本人以外なのでツールが「権限がありません」と断り、権限はコードで守れています（動画でもそう言っています）。
  - **評価**：問い合わせ 40 件（有給 6・貸出 PC 10・手順書 12・依頼 8・対象外 4。`eval/questions.jsonl`）で、最初に選んだツールと引数を採点しました（手順書は、モデルが出した検索の言葉で目的の手順書が 1 位に出るか）。
    - 日付を入れる前：ツールの選び方 **35/40**、引数まで正しい **25/40**（有給 6/6・貸出 PC **0/10**・手順書 11/12・依頼 4/8・対象外 4/4。1 件 平均 13.4 秒）。
    - 日付を入れた後：ツールの選び方 **34/40**、引数まで正しい **32/40**（有給 6/6・貸出 PC **8/10**・手順書 10/12・依頼 4/8・対象外 4/4。1 件 平均 13.3 秒）。「貸出 PC は何日まで借りられますか」は 1 回目は手順書を検索し、2 回目は none でした（プロンプトが変わったため）。
    - 依頼（チケット）は 4/8 のままで、ツールを選ばない・貸出 PC の予約と取り違えるなど、いちばん弱いところです。数字はすべて実際の実行のもので、評価の問い合わせや答えを結果に合わせて変えてはいません。
  - 使ったもの：Python 3.12.16（`movie-work/toolchains` の uv 0.13.10 で作った仮想環境 `.venv`）・LangGraph 1.2.24（langchain-core 1.8.5）・llama-cpp-python 0.3.19（CPU の wheel、llama.cpp）・FastAPI 0.165.0・Starlette 1.10.0・uvicorn 0.54.0・Jinja2 3.1.6・python-multipart 0.0.34・httpx 0.29.0・pydantic 2.14.4・scikit-learn 1.9.1（下の DLL のため）・pytest 9.2.0。
- **再現・変更したもの**
  - Windows・VS Code・Chrome の画面そのもの（共通の部品）、ポインター・キー入力・IME の表示。
  - 作業フォルダーのパス（実際の作業フォルダーを `C:\dev\helpdesk-agent`、モデルのフォルダーを `C:\dev\helpdesk-agent\models` と表示。出力の中のパスも同じに置き換え）。ターミナルのプロンプトの `(.venv)` と、ステータスバーのインタープリターは再現です。
  - **今日の日付**：アプリの「今日」は動画の日付（2026-11-08）に固定しています（`HELPDESK_TODAY`。実際の実行は 2026/11/28）。pytest の色は `PY_COLORS=1` で付けています。
  - **待ち時間**：この PC はほかの作業で CPU がほぼ 100% のため、モデルの生成は 1 秒に 2〜3 トークンほどで、1 つの問い合わせに 1〜4 分かかりました。動画では待ち時間をカット（時計を進める）し、実際の秒数は出力と画面に出ているとおりです。
  - **uvicorn の停止**：取り込みでは Ctrl+C を送れないので、uvicorn 自身の終了処理（`should_exit`）で止めています（`serve_stop.py`）。動画では Ctrl+C で、出ている終了のログは本物です。
  - チャット画面の入力欄への入力の途中経過と、送信してから回答が出るまでの間（タブの読み込み表示）。
  - カットの後に出来上がっている形で見せたもの：`tests/conftest.py`・`tests/test_graph.py`、`eval/questions.jsonl`・`helpdesk/evaluate.py`、`tests/test_tools.py`、チャット画面（`app/`）、`tests/test_guard.py`。中身は実際に動かしたものです。

## ぼかし（編集でかけたもの）

ありません。社員は架空の ID（`E1001` など）と部署だけで、名前・連絡先はデータにもありません。手順書のアドレスは `example.invalid` です。

## DLL について（この PC の事情）

この PC には Visual C++ の再頒布パッケージの OpenMP（`vcomp140.dll`）と `vcruntime140_1.dll` がなく、`msvcp140.dll` は古い版です。llama-cpp-python 0.3.19 の CPU の wheel の `llama.dll` は、そのままでは読み込めませんでした。
ファイルのコピーやインストールはせず、`vcruntime140_1.dll` は Python（toolchains）に同梱のもの、`vcomp140.dll`・`msvcp140.dll` は scikit-learn の wheel に同梱のもの（`sklearn/_distributor_init.py` が import のときに読み込む）を使っています（`scripts/serve_llm.py` の `import sklearn`。ai-usedcar-price と同じ方法）。

## 録画の手順

1. `npm run dev` で一覧ページを開き、「社内ヘルプデスク AI エージェントの開発（ローカル LLM・ツール呼び出し・評価）」を再生します（または `public/videos/ai-helpdesk-agent/index.html` を直接開きます）。
2. ブラウザを全画面（F11）にして、画面録画を開始 → Space キーで再生。終わると最後の画面で止まります。

## 再生される内容

| STEP | 画面 | 内容 | ミスと修正 |
| --- | --- | --- | --- |
| 1 企画とツール | VS Code | README・企画メモ（ローカル LLM・守ること）・`helpdesk/tools.py`（4 つのツール・本人と人事だけ・依頼者はログインした人）・`data/employees.json` | |
| 2 ローカル LLM | VS Code | `scripts/serve_llm.py`（モデル 1 つ・CPU 3 スレッド・scikit-learn の DLL・空きメモリの確認）→ `python scripts/serve_llm.py`（空きメモリ 3.3 GB・2.32 GiB・KV 432 MiB） | |
| 3 LangGraph のグラフ | VS Code | ルーターの JSON スキーマ → グラフのつなぎ方を入力 → `python -m helpdesk.chat "有給はあと何日残っていますか？"` | **ツールを呼び続ける**：GraphRecursionError → none と MAX_STEPS → 回答 → `pytest tests/test_graph.py` |
| 4 評価（40 問） | VS Code | `eval/questions.jsonl`・`helpdesk/evaluate.py` → `python -m helpdesk.evaluate`（35/40・25/40） | **日付が違う**：貸出 PC 0/10（2023 年）→ 日付・週・カレンダー・検証 → `pytest tests/test_tools.py` → 34/40・32/40（貸出 PC 8/10、依頼 4/8 は弱いまま） |
| 5 チャット画面 | VS Code・Chrome | `app/main.py` → `uvicorn` → 有給（12.5 日）→ 貸出 PC（日付の取り違えを赤い枠で） | |
| 6 ガードレール | VS Code・Chrome | VPN（手順どおり）→ 手順書に紛れた指示 → `helpdesk/guard.py`・検索・プロンプト → `pytest tests/test_guard.py` → uvicorn の再起動 → VPN・別の人の有給（ツールが断る） | |
| 7 作り話の番号 | Chrome・VS Code | トナーの交換の依頼 | **作り話の番号**：T-123456 → 番号の確認と router への戻し → `pytest tests/test_graph.py` → 再起動 → `create_ticket`・HD-20261108-001 |
| 8 テスト | VS Code | `pytest`（7 件合格） | |

チャプター：0:00 オープニング／0:06 企画とツール／0:24 ローカル LLM／0:43 LangGraph のグラフ／2:04 評価（40 問）／4:00 チャット画面／4:47 ガードレール／7:00 作り話の番号／8:37 テスト

### 日本語入力（Microsoft IME と同じ流れ）

コードのコメント・docstring・エラーのメッセージと、チャット画面に入力する問い合わせは、ローマ字入力 → 変換 → 確定の流れで入力しています（`js/scenario.js` の `JA`）。

## キー操作 / URL パラメータ

Space＝再生 / 一時停止、R＝最初から、C＝字幕の表示切替、H＝ヒントを隠す。`?t=83`（秒）・`?from=4`（4 番目の場面から）・`?speed=1.3`・`?captions=0`。

## プロジェクトと取り込みについて

- `node tools/snapshots/ai-helpdesk-agent/capture.js [作業フォルダー] [--resume]` で、作業フォルダーのプロジェクトを段階ごとに実行し直して `js/runs.js` と `js/app-snapshot.js` を作り直せます（ポート 4832 のモデルのサーバーと 4831 のチャット画面を使い、終わるとすべて止めます。この PC では 50〜60 分かかります。各段階の結果を `capture-checkpoint.json` に残すので、途中で止まっても `--resume` で続きから実行できます）。`node tools/snapshots/ai-helpdesk-agent/build-files.js` で `js/files.js` を作り直せます。
- 作業フォルダー（既定は `C:/Users/Administrator/Documents/movie-work/ai-helpdesk-agent/helpdesk-agent`）に uv で仮想環境（`.venv`）を作り、`uv pip install` で入れています（llama-cpp-python は `https://abetlen.github.io/llama-cpp-python/whl/cpu` の wheel）。このリポジトリの package.json・node_modules には何も追加していません。
- 開発中に起きて、録画の前に直したもの：最初の取り込みは、チャット画面のフォームに必要な `python-multipart` を入れていなかったため、画面の起動で止まりました（`pyproject.toml` に追加）。また、取り込みのツールが評価の出力を記録した後に別のデータで上書きしていたため、評価は直してから実行し直しました（どちらも動画の中身には影響しません）。
- ライセンス：モデル Qwen3-4B は Apache-2.0。LangGraph・langchain-core・llama-cpp-python・FastAPI・pydantic・pytest は MIT、Starlette・uvicorn・Jinja2・httpx・scikit-learn は BSD-3-Clause、python-multipart は Apache-2.0。データセットはダウンロードしていません（社員・手順書・問い合わせは自作）。
- 範囲外（このデモでは作っていないもの）：社内の認証（ログイン）、実際の勤怠・資産管理・チケットのシステムとの連携、会話の記録の保存、複数人の同時利用。
