# usedcar-price

中古車の買取査定 AI（自主開発）。架空の車種（コンパクト A・ミニバン D …）の取引を `scripts/make_data.py` で合成したデータで、
LightGBM が対数の価格の中央値と 10〜90% の範囲を予測し、根拠（SHAP）を出す。実在の車種・メーカー・店とは関係ありません。

```
uv venv && uv pip install -e . --group dev
python scripts/make_data.py        # data/listings.csv（取引 約 1.3 万件）
python -m satei.tune --trials 25   # Optuna（同じ車が分かれない GroupKFold）
python -m satei.train              # 学習と評価（テストは学習にない車だけ）
uvicorn app.main:app --port 4801   # 査定画面
pytest
```
