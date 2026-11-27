# tray-counter — 部品トレイの個数カウント AI（自主開発）

組立ラインに部品を供給するトレイ（部品セット）を上から撮り、ボルト・ナット・ワッシャー・ばねの数を数えて、セットの入り数と比べる。
物体検出は Ultralytics YOLO（YOLO11n・AGPL-3.0、手元での自主開発に使用）、トレイの位置合わせは OpenCV。
画像はすべて `scripts/render.py` で描いた合成画像（正解の枠も描いた位置から自動で作る。実在の部品・工場の写真ではない）。

```
python scripts/render.py               # 合成画像と正解の枠 → data/
python -m counter.train                # 学習 → models/counter.pt
python -m counter.evaluate --split val # 数え方の評価（トレイごと）
uvicorn app.main:app --port 4811       # 検品ステーションの画面
pytest
```
