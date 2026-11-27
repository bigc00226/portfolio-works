"""合成データ：架空の動画学習サービス「まなびサンプル」（月額・年額のサブスク）の会員と利用ログ。

実在のサービス・会員とは関係ありません。会員ごとに見えない「熱量」が週ごとに揺れ、入会から半年ほどで少し冷め、
ときどき急に下がる（生活の変化・再生の不具合）。熱量が下がると視聴が減り、請求日に解約しやすくなる。
ほかの理由：入会キャンペーン（最初の 3 か月半額）の終了、広告から入った人、プレミアムの値上げ（2026-08）、
カードの支払い失敗（再試行でも払えないと 14 日後に強制解約）。解約する人の多くは手続きの直前に解約ページを開く。

    python scripts/make_data.py        # data/ に CSV 5 つ（2024-09-30〜2026-10-31）
"""
from pathlib import Path

import numpy as np
import pandas as pd

SEED = 20261103
START = np.datetime64("2024-09-30")  # 最初の週（月曜）
END = np.datetime64("2026-11-01")    # この日より前のデータ（11/2 に書き出した想定）
OUT = Path(__file__).resolve().parents[1] / "data"
PLANS = np.array(["basic", "premium", "annual"])
FEE = np.array([1480, 2980, 29800])
PRICE_UP = np.datetime64("2026-08-01")  # プレミアム 2,980 → 3,280 円
CAMPAIGNS = [("2025-03-15", "2025-05-01"), ("2025-09-15", "2025-11-01"), ("2026-03-15", "2026-05-01")]
CHANNELS = np.array(["ad", "referral", "organic"])
TOPICS = np.array(["content", "account", "other"])

rng = np.random.default_rng(SEED)
sig = lambda x: 1 / (1 + np.exp(-x))
D = lambda n: np.asarray(n, dtype="timedelta64[D]")


def add_months(signup, k):
    """入会日と同じ日付の k か月後（その月にない日付は月末）"""
    m = signup.astype("datetime64[M]") + np.asarray(k).astype("timedelta64[M]")
    first = m.astype("datetime64[D]")
    mlen = ((m + np.timedelta64(1, "M")).astype("datetime64[D]") - first).astype(int)
    dom = (signup - signup.astype("datetime64[M]").astype("datetime64[D]")).astype(int)
    return first + D(np.minimum(dom, mlen - 1))


def in_campaign(day):
    return np.any([(day >= np.datetime64(a)) & (day < np.datetime64(b)) for a, b in CAMPAIGNS], axis=0)


class Members:
    """会員の状態：熱量 e と直近 8 週の熱量、再生の不具合の残り週、最後に請求した月（入会から何か月目）、次の請求日"""

    def __init__(self, cap):
        self.n = 0
        self.signup = np.zeros(cap, "datetime64[D]")
        self.plan = np.zeros(cap, int)
        self.channel = np.zeros(cap, int)
        self.campaign = np.zeros(cap, bool)
        self.card_risk = np.zeros(cap, bool)
        self.e0, self.e = np.zeros(cap), np.zeros(cap)
        self.hist = np.zeros((cap, 8))
        self.issue = np.zeros(cap, int)
        self.issue_hits = np.zeros(cap)
        self.month = np.zeros(cap, int)
        self.next_bill = np.zeros(cap, "datetime64[D]")
        self.alive = np.zeros(cap, bool)
        self.cancel = np.full(cap, np.datetime64("NaT", "D"))
        self.kind = np.full(cap, "", object)

    def add(self, signup, e0, months):
        k = len(signup)
        i = np.arange(self.n, self.n + k)
        self.plan[i] = plan = rng.choice(3, k, p=[0.58, 0.27, 0.15])
        step = np.where(plan == 2, 12, 1)
        self.signup[i] = signup
        self.channel[i] = rng.choice(3, k, p=[0.45, 0.2, 0.35])
        self.campaign[i] = in_campaign(signup) & (plan != 2)
        self.card_risk[i] = rng.random(k) < 0.08
        self.e0[i] = e0
        self.e[i] = e0 - 0.5 * np.minimum(months, 6) / 6
        self.hist[i] = self.e[i][:, None]
        self.month[i] = months // step * step
        self.next_bill[i] = add_months(signup, self.month[i] + step)
        self.alive[i] = True
        self.n += k


def main():
    OUT.mkdir(exist_ok=True)
    M = Members(14000)
    usage, support, payments, web, quit_rows, quit_sup = [], [], [], [], [], []

    # 2024-09-30 の時点の会員（2022-01 から入会。長く続いている人ほど熱量が高め）
    signup0 = START - D(rng.integers(1, 1003, 3300))
    months0 = ((START - signup0).astype(int) / 30.44).astype(int)
    M.add(signup0, rng.normal(0.25 + 0.12 * np.minimum(months0, 24) / 24, 0.9), months0)

    for w, week in enumerate(np.arange(START, END, np.timedelta64(7, "D"))):
        end = min(week + D(7), END)
        # 新しい会員（1 月・4 月は多め、キャンペーン中は 1.7 倍）
        month = int(str(week)[5:7])
        k = rng.poisson(52 * {1: 1.3, 4: 1.35, 5: 1.1, 8: 0.85, 12: 0.8}.get(month, 1.0) * (1.7 if in_campaign(week) else 1.0))
        if k:
            M.add(np.sort(week + D(rng.integers(0, 7, k))), rng.normal(0, 1, k), np.zeros(k, int))

        a = np.flatnonzero(M.alive[: M.n] & (M.signup[: M.n] < end))
        # 熱量：入会から半年かけて冷める ＋ 週ごとの揺れ ＋ ときどき急に下がる・再生の不具合
        tenure_w = np.maximum((week - M.signup[a]).astype(int) / 7, 0)
        mu = M.e0[a] - 0.5 * np.minimum(tenure_w, 26) / 26
        M.e[a] += 0.10 * (mu - M.e[a]) + 0.22 * rng.normal(size=len(a))
        shock = rng.random(len(a)) < 0.008
        M.e[a[shock]] -= rng.uniform(0.8, 1.8, shock.sum())
        start = (rng.random(len(a)) < 0.004) & (M.issue[a] == 0)
        M.issue[a[start]] = rng.integers(2, 6, start.sum())
        bad = M.issue[a] > 0
        M.e[a[bad]] -= 0.12
        M.issue[a[bad]] -= 1
        M.hist[a, w % 8] = e = M.e[a]

        # 視聴（その週に見た人だけ行がある）
        minutes = np.round(np.exp(3.4 + 0.55 * e + 0.45 * rng.normal(size=len(a)))).astype(int)
        u = (rng.random(len(a)) < sig(1.0 + 1.6 * e)) & (minutes > 0)
        usage.append(pd.DataFrame({"member_id": a[u], "week": week, "minutes": minutes[u], "sessions": 1 + rng.poisson(minutes[u] / 22)}))

        # 問い合わせ（再生の不具合の間は多い）・ヘルプや料金のページ・解約ページ（解約しない人もときどき見る）
        n_sup = rng.poisson(0.010 + 0.06 * bad + 0.012 * (e < -1.2))
        who = np.repeat(a, n_sup)
        cat = np.where(np.repeat(bad, n_sup), "playback", TOPICS[rng.integers(0, 3, len(who))])
        support.append(pd.DataFrame({"member_id": who, "date": week + D(rng.integers(0, 7, len(who))), "category": cat}))
        M.issue_hits[a] = M.issue_hits[a] * 0.93 + (bad & (n_sup > 0))
        for page, lam in (("help", 0.05), ("pricing", 0.02), ("cancel", 0.004)):
            who = np.repeat(a, rng.poisson(lam, len(a)))
            web.append(pd.DataFrame({"member_id": who, "date": week + D(rng.integers(0, 7, len(who))), "page": page}))

        # 請求日：解約するか（月額は毎月、年額は更新のとき）→ しなければ支払い
        b = a[(M.next_bill[a] >= week) & (M.next_bill[a] < end)]
        if not len(b):
            continue
        day = M.next_bill[b]
        step = np.where(M.plan[b] == 2, 12, 1)
        k = M.month[b] + step  # 入会から何か月目の請求か
        e4 = M.hist[b][:, [(w - j) % 8 for j in range(4)]].mean(1)
        drop = np.maximum(0, M.hist[b][:, [(w - j) % 8 for j in range(4, 8)]].mean(1) - e4)
        issue = np.minimum(M.issue_hits[b], 2)
        promo_end = M.campaign[b] & (k == 3)
        price_up = (M.plan[b] == 1) & (day >= PRICE_UP) & (day < PRICE_UP + D(31))
        season = np.isin(day.astype("datetime64[M]").astype(int) % 12 + 1, [4, 9])
        logit = np.where(
            M.plan[b] == 2,
            -1.5 - 0.9 * e4 - 0.6 * drop + 0.3 * issue,
            -3.55 - 0.85 * e4 - 0.9 * drop + 0.45 * issue + 1.5 * promo_end + 0.6 * price_up
            + 0.3 * (M.channel[b] == 0) + 0.45 * (k < 3) + 0.15 * season,
        ) + 0.25 * rng.normal(size=len(b))
        quit_ = rng.random(len(b)) < sig(logit)
        for i, d in zip(b[quit_], day[quit_]):
            M.alive[i], M.cancel[i], M.kind[i] = False, d, "voluntary"
            if rng.random() < 0.92:  # 解約の手続き（解約ページ → 引き止めの案内 → 確定）
                quit_rows += [(i, d - D(x)) for x in rng.integers(0, 10, rng.integers(1, 4))]
            if rng.random() < 0.3:  # 少し前にも一度見ていた
                quit_rows.append((i, d - D(rng.integers(10, 41))))
            if rng.random() < 0.15:
                quit_sup.append((i, d - D(rng.integers(0, 15))))

        pay, d, k = b[~quit_], day[~quit_], k[~quit_]
        fee = FEE[M.plan[pay]].astype(float)
        fee[(M.plan[pay] == 1) & (d >= PRICE_UP)] = 3280
        fee[M.campaign[pay] & (k < 3)] *= 0.5
        fail = rng.random(len(pay)) < np.where(M.card_risk[pay], 0.15, 0.018)
        ok1 = fail & (rng.random(len(pay)) < 0.5)        # 3 日後の再試行で払えた
        ok2 = fail & ~ok1 & (rng.random(len(pay)) < 0.5)  # 7 日後に払えた
        lost = fail & ~ok1 & ~ok2                         # 払えない → 14 日後に強制解約
        for mask, dd, status in ((~fail, d, "paid"), (fail, d, "failed"), (ok1, d + D(3), "paid"),
                                 (ok2 | lost, d + D(3), "failed"), (ok2, d + D(7), "paid"), (lost, d + D(7), "failed")):
            payments.append(pd.DataFrame({"member_id": pay[mask], "date": dd[mask], "amount": fee[mask].astype(int), "status": status}))
        asked = fail & (rng.random(len(pay)) < 0.35)
        support.append(pd.DataFrame({"member_id": pay[asked], "date": d[asked] + D(rng.integers(1, 6, asked.sum())), "category": "billing"}))
        M.alive[pay[lost]], M.cancel[pay[lost]], M.kind[pay[lost]] = False, d[lost] + D(14), "involuntary"
        M.month[pay] = k
        M.next_bill[pay] = add_months(M.signup[pay], k + np.where(M.plan[pay] == 2, 12, 1))

    web.append(pd.DataFrame(quit_rows, columns=["member_id", "date"]).assign(page="cancel"))
    support.append(pd.DataFrame(quit_sup, columns=["member_id", "date"]).assign(category="cancel"))

    # 書き出し（10/31 まで。11/1 以降に起きる強制解約はまだ知らない）
    n = M.n
    cancel = M.cancel[:n].copy()
    cancel[cancel >= END] = np.datetime64("NaT", "D")
    ids = np.array([f"M{i + 1:05d}" for i in range(n)])
    members = pd.DataFrame({
        "member_id": ids, "signup_date": M.signup[:n], "plan": PLANS[M.plan[:n]], "channel": CHANNELS[M.channel[:n]],
        "campaign": M.campaign[:n].astype(int), "cancel_date": cancel, "cancel_type": np.where(np.isnat(cancel), "", M.kind[:n]),
    })
    tables = {"members": members}
    for name, parts, key in (("usage_weekly", usage, "week"), ("support_tickets", support, "date"),
                             ("payments", payments, "date"), ("web_events", web, "date")):
        t = pd.concat(parts, ignore_index=True)
        t[key] = t[key].astype("datetime64[s]")
        t = t[t[key] < END].sort_values([key, "member_id"], kind="stable")
        t["member_id"] = ids[t["member_id"].to_numpy(int)]
        tables[name] = t
    for name, t in tables.items():
        t.to_csv(OUT / f"{name}.csv", index=False, date_format="%Y-%m-%d")

    print(f"会員 {n:,} 人（10/31 の時点で契約中 {members.cancel_date.isna().sum():,} 人）")
    for name, t in tables.items():
        print(f"  data/{name + '.csv':<20} {len(t):>8,} 行")
    print("月初の会員と、30 日以内の解約率（うち支払い失敗による強制解約）")
    m = members
    for s in pd.date_range("2025-04-01", "2026-10-01", freq="MS"):
        act = m[(m.signup_date < s) & (m.cancel_date.isna() | (m.cancel_date >= s))]
        q = act.cancel_date.ge(s) & act.cancel_date.lt(s + pd.Timedelta(days=30))
        print(f"  {s:%Y-%m}  {len(act):>6,} 人  {q.mean():5.1%}  ({(q & act.cancel_type.eq('involuntary')).mean():.1%})")


if __name__ == "__main__":
    main()
