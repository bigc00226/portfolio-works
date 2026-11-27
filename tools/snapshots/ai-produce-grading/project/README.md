# ichigo-grading — いちごの等級判定 AI（自主開発）

選果ラインのカメラの画像から、いちごの等級（秀・優・良・規格外）を判定する。
PyTorch（torchvision の ResNet18）で転移学習し、選果場の PC では ONNX Runtime（CPU）で動かす。
画像はすべて `scripts/render.py` で描いた合成画像（実在の果実・選果場の写真ではない）。

```
python scripts/render.py           # 合成画像 → data/
python -m grading.train            # 学習 → models/resnet18.pt
python -m grading.evaluate         # テスト（11/4 の朝の果実）
python -m grading.gradcam          # Grad-CAM → reports/gradcam.png
python -m grading.export           # ONNX → models/grader.onnx と速度
uvicorn app.main:app --port 4810   # 選果ラインの画面
pytest
```
