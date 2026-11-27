"""モデルに入れる列。学習と API で同じ定義を使う"""
NUMERIC = ["age", "income_man", "amount", "prior_orders", "prior_late", "night_order", "same_address"]
CATEGORICAL = ["employment", "category"]
FEATURES = NUMERIC + CATEGORICAL
MONITORED = ["age", "income_man", "amount"]  # ドリフトを見る列（ほかにスコア）
LABELS = {"age": "年齢", "income_man": "年収（万円）", "amount": "注文金額（円）", "score": "スコア（PD）"}


def frame(df):
    """モデルの入力：数値は float にそろえる（欠けた値が来ても型が変わらないように）"""
    return df[FEATURES].astype({c: "float64" for c in NUMERIC})
