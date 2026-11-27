# credit-mlops — 後払い審査モデルの運用基盤（自主開発）

EC の後払い決済の審査モデルを MLflow に記録・登録し、推論 API（FastAPI）は別名（champion / challenger）で
モデルを読み込む。シャドー → カナリア 10% → ドリフトの監視（PSI）→ 再学習のトリガー までを回す。
申込と支払いの結果はすべて合成データ（scripts/make_data.py、架空）。

## 動かし方

    uv venv --seed
    uv pip install -r pyproject.toml --extra dev
    mlflow server --backend-store-uri sqlite:///mlflow.db --artifacts-destination ./mlartifacts --port 4830 --workers 1
    python scripts/make_data.py
    python -m credit.train --model hgb --alias champion
    uvicorn app.main:app --port 4831
    python scripts/replay.py --from 2026-11-01 --to 2026-11-07
    python -m credit.monitor
    pytest

## フォルダー
- credit/ — データ・特徴量・学習（MLflow）・モデルレジストリ・カナリアの振り分け・PSI・監視
- app/ — 推論 API と運用の画面（FastAPI ＋ Jinja2）
- config/serving.json — champion / shadow / canary と、カナリアの割合
- docs/plan.md — 企画メモ
