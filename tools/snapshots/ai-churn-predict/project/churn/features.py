"""月初（スナップショット）ごとの特徴量とラベル

1 行 = その月初に契約中の会員 1 人。特徴量はスナップショットより前のデータだけから作り、
ラベル churn は「スナップショットから 30 日以内に解約したか」。
"""
import pandas as pd

DAY = pd.Timedelta(days=1)
WEEK = pd.Timedelta(days=7)
HORIZON = 30  # 何日以内の解約を予測するか

FEATURES = [
    "tenure_m", "is_premium", "is_annual", "annual_renewal_30d", "from_ad", "from_referral", "on_promo", "promo_ends_30d",
    "minutes_4w", "active_weeks_4w", "sessions_4w", "trend_4w", "weeks_since_last",
    "support_90d", "support_playback_90d", "payfail_90d", "payfail_open",
    "cancel_visits_30d",
]


def window(df, s, days, col="date"):
    """s の前の days 日間の行（s の当日から後は含めない）"""
    return df[(df[col] >= s - days * DAY) & (df[col] < s)]


def count(df, ids):
    return df.groupby("member_id").size().reindex(ids, fill_value=0)


def total(df, col, ids):
    return df.groupby("member_id")[col].sum().reindex(ids, fill_value=0)


def snapshot(d, s):
    """s の時点で契約中の会員：特徴量・プラン・ラベル（s から 30 日以内に解約したか）"""
    s = pd.Timestamp(s)
    m = d.members
    m = m[(m.signup_date < s) & (m.cancel_date.isna() | (m.cancel_date >= s))].set_index("member_id")
    ids = m.index
    f = pd.DataFrame(index=ids)
    f["plan"] = m.plan
    f["tenure_m"] = (s - m.signup_date).dt.days / 30.44
    f["is_premium"] = (m.plan == "premium").astype(int)
    f["is_annual"] = (m.plan == "annual").astype(int)
    f["annual_renewal_30d"] = (f.is_annual.eq(1) & (f.tenure_m % 12 > 11)).astype(int)  # 年額の更新が 30 日以内
    f["from_ad"] = (m.channel == "ad").astype(int)
    f["from_referral"] = (m.channel == "referral").astype(int)
    promo = m.campaign.eq(1) & (f.tenure_m < 3)
    f["on_promo"] = promo.astype(int)
    f["promo_ends_30d"] = (promo & (f.tenure_m >= 2)).astype(int)

    # 視聴：直近 4 週と、その前の 8 週（どちらも s の前に終わった週）
    u = d.usage[(d.usage.week + WEEK <= s) & (d.usage.week + WEEK > s - 12 * WEEK)]
    last4 = u[u.week + WEEK > s - 4 * WEEK]
    prev8 = u[u.week + WEEK <= s - 4 * WEEK]
    f["minutes_4w"] = total(last4, "minutes", ids)
    f["active_weeks_4w"] = count(last4, ids)
    f["sessions_4w"] = total(last4, "sessions", ids)
    f["trend_4w"] = (f.minutes_4w + 30) / (total(prev8, "minutes", ids) / 2 + 30)  # 1 より小さいと減っている
    seen = d.usage[d.usage.week + WEEK <= s].groupby("member_id").week.max().reindex(ids)
    f["weeks_since_last"] = ((s - seen).dt.days / 7).fillna(52).clip(upper=52).round()

    # 問い合わせ・支払い（直近の支払いが失敗のままなら未解決）
    sup = window(d.support, s, 90)
    f["support_90d"] = count(sup, ids)
    f["support_playback_90d"] = count(sup[sup.category == "playback"], ids)
    pay = window(d.payments, s, 90)
    f["payfail_90d"] = count(pay[pay.status == "failed"], ids)
    last = window(d.payments, s, 14).sort_values("date", kind="stable").groupby("member_id").status.last()
    f["payfail_open"] = last.eq("failed").reindex(ids, fill_value=False).astype(int)

    # 解約ページの閲覧
    web = window(d.web, s, 30)
    f["cancel_visits_30d"] = count(web[web.page == "cancel"], ids)

    f["churn"] = (m.cancel_date.ge(s) & m.cancel_date.lt(s + HORIZON * DAY)).astype(int)
    f.insert(0, "snapshot", s)
    return f.reset_index()


def build(d, snapshots):
    return pd.concat([snapshot(d, s) for s in snapshots], ignore_index=True)
