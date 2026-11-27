# nurse-roster — 病棟の勤務表の自動作成（自主開発）

サンプル総合病院 4 階東病棟（架空）の看護師 30 人・1 か月の勤務表（日勤・夜勤・明け・休み）を、
数理最適化（OR-Tools の CP-SAT）で作ります。病棟・看護師・希望はすべて架空で、データは `scripts/make_data.py` が合成します。

```powershell
uv venv; uv pip install -e . --group dev
python scripts/make_data.py                        # data/ に合成データ
python -m roster.solve                             # 12 月の勤務表 → out/roster_2026-12.json
python -m roster.check out/roster_2026-12.json     # できた勤務表をルールどおりか確かめる
uvicorn app.main:app --port 4840                   # 勤務表の画面
pytest
```

- ルールと重み：`roster/rules.py`、企画メモ：`docs/plan.md`
- モデル：`roster/model.py`（変数・制約・目的関数）、解く・保存：`roster/solve.py`
