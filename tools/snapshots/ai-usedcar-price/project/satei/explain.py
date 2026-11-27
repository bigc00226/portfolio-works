"""査定の根拠：SHAP（対数の価格への寄与）を「何 % 上がる・下がる」に。価格 ＝ 基準 × 寄与ごとの倍率 の掛け算になる"""
import numpy as np

LABELS = {"model": "車種", "grade": "グレード", "color": "色", "drive": "駆動", "year": "年式", "mileage_km": "走行距離",
          "repaired": "修復歴", "inspection_months": "車検の残り", "month": "取引の時期（相場）"}


def shown(name, v):
    if name == "mileage_km":
        return f"走行距離 {v:,} km"
    if name == "year":
        return f"年式 {v} 年"
    if name == "repaired":
        return "修復歴あり" if v else "修復歴なし"
    if name == "inspection_months":
        return f"車検の残り {v} か月"
    if name == "month":
        return "取引の時期（相場）"
    return f"{LABELS[name]}：{v}"


def reasons(contrib, x):
    """特徴量ごとの倍率（−13% など）を、効きの大きい順に。基準は学習データの平均的な車（最後の列）"""
    out = [(shown(f, x[f]), float(np.expm1(c))) for f, c in zip(x.index, contrib[:-1])]
    return sorted(out, key=lambda t: -abs(t[1]))
