"""施策の対象選び：期待損失（解約確率 × LTV）から、施策の期待値がプラスになる人を大きい順に"""
MARGIN = 0.7        # 粗利率
SAVE_RATE = 0.30    # 引き止め率：施策で解約をやめる人の割合（仮定。A/B テストで確かめる）
OFFER_COST = 500    # 1 人あたりの施策の費用（クーポン・連絡）
FEE_MONTH = {"basic": 1480, "premium": 3280, "annual": 29800 / 12}


def ltv(plan, months):
    """続けてもらえた場合の粗利：月額 × 粗利率 × 平均の残り月数（プランごと）"""
    return plan.map(FEE_MONTH) * MARGIN * plan.map(months)


def choose(df, p, months, save_rate=SAVE_RATE, cost=OFFER_COST):
    out = df.assign(p=p, ltv=ltv(df.plan, months))
    out["loss"] = out.p * out.ltv                   # 期待損失
    out["value"] = out.loss * save_rate - cost      # 施策の期待値
    return out[out.value > 0].sort_values("value", ascending=False)
