# call-forecast — コールセンターの入電予測と人員計画（自主開発）

サンプル通販 お客様センター（架空）の 30 分ごとの入電数を Prophet で予測し、アーラン C で必要なオペレーターの人数とシフトを出します。
会社・入電はすべて架空で、データは `scripts/make_data.py` が合成します（2024-11-01〜2026-10-31、受付は毎日 9:00〜21:00）。

```powershell
uv venv; uv pip install -e . --group dev
python scripts/make_data.py        # data/ に合成データ
python -m forecast.backtest        # ローリング・オリジンの検証（2026-05〜10 の 6 回）
python -m forecast.plan            # 11 月の予測と人員計画 → out/plan_2026-11.json
uvicorn app.main:app --port 4841   # 人員計画の画面
pytest
```
