# review-aspects — 商品レビューの観点別分析（自主開発）

化粧品・日用品の EC で、レビューを **観点（保湿・香り・刺激・使用感・価格・容器）× 肯定／否定** に分けて数える。
日本語 BERT を追加学習（ファインチューニング）し、キーワードのベースラインと比べる。

- **データ**：架空の EC「みほんコスメ」のレビュー（`data/reviews.csv`）。文はすべて架空（自分で書いたもの）、
  観点のラベルは注釈の決まり（`docs/plan.md`）どおりに手でつけた。商品も架空。
- **モデル**：`tohoku-nlp/bert-base-japanese-v3`（東北大学、Apache-2.0）。単語の分割に fugashi（MeCab）と unidic-lite。
- **CPU で学習**：`torch.set_num_threads(3)`、3 エポック。

```powershell
uv venv; uv pip install -r pyproject.toml --group dev   # PyTorch は CPU 版
python -m absa.data          # 件数・ラベル・長さ
python -m absa.baseline      # キーワードのベースライン（テスト）
python -m absa.train         # 追加学習 → models/bert-aspects
python -m absa.evaluate      # テストで評価（しきい値は検証で選ぶ）→ reports/eval.json
python -m absa.predict       # 全レビューにラベル → reports/predictions.csv
uvicorn app.main:app --port 4820
pytest
```
