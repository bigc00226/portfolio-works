# helpdesk-agent — 社内ヘルプデスク AI エージェント（自主開発）

社内の IT・総務の問い合わせに答えるエージェント。LangGraph の状態グラフ（router → tools → answer）で、
ローカルの LLM（Qwen3-4B・llama.cpp）がツールを選び、ツールの結果だけを使って答える。社員・データ・手順書はすべて架空。

## 動かし方

    uv venv --seed
    uv pip install -r pyproject.toml --extra dev --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu
    python scripts/serve_llm.py                 # ローカル LLM のサーバー（127.0.0.1:4832）
    python -m helpdesk.chat "有給はあと何日？"
    python -m helpdesk.evaluate                 # 問い合わせ 40 件でツールの選び方と引数を採点
    uvicorn app.main:app --port 4831            # チャット画面
    pytest

## フォルダー
- helpdesk/ — グラフ・プロンプト・ツール（権限と引数の確認）・手順書の検索・評価
- data/ — 社員（有給）・貸出 PC・予約・チケット（架空）
- docs_kb/ — 社内の手順書（架空）
- eval/questions.jsonl — 評価用の問い合わせ
- app/ — チャット画面（FastAPI ＋ Jinja2）
