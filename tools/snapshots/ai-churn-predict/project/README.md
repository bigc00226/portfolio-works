# churn-predict

架空の動画学習サービス「まなびサンプル」（月額・年額のサブスク）の解約予測と、引き止め施策の対象選び。
自主開発。データは `scripts/make_data.py` が作る合成データで、実在のサービス・会員とは関係ありません。

```
uv venv && uv pip install -e . --group dev
python scripts/make_data.py              # data/ に CSV 5 つ
python -m churn.train --model logreg     # ベースライン（ロジスティック回帰）
python -m churn.train --model hgb        # HistGradientBoosting ＋ 確率の校正 ＋ SHAP
python -m churn.target                   # 11/1 時点の会員から施策の対象を選ぶ
uvicorn app.main:app --port 4800         # ダッシュボード
pytest
```
