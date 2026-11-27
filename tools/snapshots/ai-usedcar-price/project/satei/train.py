"""学習と評価：python -m satei.train（モデルは models/model.joblib、評価は reports/eval.json）"""
import json
import time
from pathlib import Path

import joblib
import numpy as np

from . import data, features, split
from .model import PriceModel, params

ROOT = Path(__file__).resolve().parents[1]


def main():
    df = data.load()
    train, test = split.split(df)
    fit, valid = split.split(train, seed=1)  # 検証：学習の一部（区間と合計の確かめ）
    print(f"取引 {len(df):,} 件 → 学習 {len(fit):,}・検証 {len(valid):,}・テスト {len(test):,} 件")
    t0 = time.time()
    m = PriceModel().fit(features.frame(fit), features.target(fit), features.frame(valid), features.target(valid))
    shown = {k: round(v, 3) if isinstance(v, float) else v for k, v in params().items() if k not in ("verbose", "random_state")}
    print(f"LightGBM（中央値・10%・90%）学習 {time.time() - t0:.1f} 秒  {shown}")

    X, y = features.frame(test), test.price.to_numpy()
    p, lo, hi = m.predict(X)
    r = {
        "mape": float(np.mean(np.abs(p / y - 1))),            # 1 台ずつの誤差（%）の平均
        "mae": float(np.mean(np.abs(p - y))),
        "cover": float(np.mean((lo <= y) & (y <= hi))),       # 10〜90% の範囲に入った割合（80% が目安）
        "width": float(np.mean(hi - lo)),
        "total": float(p.sum() / y.sum()),                   # 合計（仕入れの予算・在庫の評価）
    }
    print(f"テスト  MAPE {r['mape']:.2%}  MAE {r['mae'] / 10000:.1f} 万円  10〜90% の範囲に入った割合 {r['cover']:.1%}（幅の平均 {r['width'] / 10000:.1f} 万円）")
    print(f"        予測の合計 / 実際の合計 {r['total']:.1%}")
    for folder in ("models", "reports"):
        (ROOT / folder).mkdir(exist_ok=True)
    joblib.dump(m, ROOT / "models" / "model.joblib")
    (ROOT / "reports" / "eval.json").write_text(json.dumps({**r, "params": shown}, ensure_ascii=False), "utf-8")


if __name__ == "__main__":
    main()
