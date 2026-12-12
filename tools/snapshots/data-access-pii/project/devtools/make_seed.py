"""架空のデータを seed/ に作る：EC の会員（raw_ec.members）と、マーケティングのメルマガの配信リスト

  python devtools/make_seed.py

決まった乱数の種から作る。名前はカナだけ、電話番号は実在しない形（090-0… など）、メールアドレスは example.invalid。
メルマガの配信リストは、会員のメールアドレス（大文字・小文字の書き方がまちまち）と、会員でない購読者が混ざる。
"""
import csv
import datetime as dt
import random
from pathlib import Path

SEI = "サトウ スズキ タカハシ タナカ イトウ ワタナベ ヤマモト ナカムラ コバヤシ カトウ ヨシダ ヤマダ ササキ ヤマグチ マツモト イノウエ キムラ ハヤシ シミズ ヤマザキ".split()
MEI = "ハナコ ユウキ ハルト ミオ ソウタ ユイ リク アオイ ハルカ ケンタ サクラ ダイスケ メグミ ショウタ アヤ タクミ".split()
PREF = "東京都 神奈川県 埼玉県 千葉県 東京都 東京都 神奈川県 茨城県 栃木県 群馬県 静岡県 大阪府".split()


def main():
    r = random.Random(20261107)
    Path("seed").mkdir(exist_ok=True)
    members = []
    for i in range(12000):
        created = dt.datetime(2020, 4, 1) + dt.timedelta(seconds=r.randrange(6 * 365 * 86400))
        members.append([f"M{100001 + i}", f"{r.choice(SEI)} {r.choice(MEI)}", f"user{i + 1:05d}@example.invalid",
                        f"0{r.choice('789')}00{r.randrange(10**7):07d}", r.randrange(1950, 2006), r.choice(PREF),
                        created.strftime("%Y-%m-%d %H:%M:%S+00")])
    with open("seed/members.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["member_id", "name_kana", "email", "phone", "birth_year", "prefecture", "created_at"])
        w.writerows(members)
    news = [m[2] if r.random() < 0.6 else m[2].capitalize() for m in r.sample(members, 2400)]
    news += [f"reader{i:04d}@example.invalid" for i in range(600)]
    r.shuffle(news)
    with open("seed/newsletter.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["email"])
        w.writerows([e] for e in news)
    print(f"seed/members.csv     {len(members):>7,} 行")
    print(f"seed/newsletter.csv  {len(news):>7,} 行（メルマガの配信リスト）")


if __name__ == "__main__":
    main()
