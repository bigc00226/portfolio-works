"""架空のデータ（みほん生活館）を seed/ に作る：EC の会員と受注、店舗のレジの会員カードと売上、アプリのカード連携

  python devtools/make_seed.py

決まった乱数の種から作るので、何度実行しても同じデータになる。人の名前はカナだけ（よくある姓と名の組み合わせ）、
電話番号は実在しない形（局番のすぐ後ろを 0 にした 090-0… など）、メールアドレスは example.invalid。
- EC の会員：Web のフォームで入力（電話番号は数字だけ・カナは全角で姓と名の間に半角スペース）
- 店舗のカード：申込書を店員がレジに入力（電話番号・カナの書き方がばらばら。古いレジ S01〜S06 は半角カナが多く、
  発行日は 2024/04/01 の形、新しいレジ S07〜S12 は 2024-04-01、本部の再発行 HQ は 20240401）
- 家の電話を家族で使っている会員がいる（電話番号が同じで名前が違う）
"""
import csv
import datetime as dt
import random
import unicodedata
from pathlib import Path

SEED = Path("seed")
START, END = dt.date(2025, 11, 1), dt.date(2026, 10, 31)  # 売上の期間（12 か月）
SEI = "サトウ スズキ タカハシ タナカ イトウ ワタナベ ヤマモト ナカムラ コバヤシ カトウ ヨシダ ヤマダ ササキ ヤマグチ マツモト イノウエ キムラ ハヤシ シミズ ヤマザキ モリ アベ イケダ ハシモト ヤマシタ イシカワ ナカジマ マエダ フジタ オガワ ゴトウ オカダ ハセガワ ムラカミ コンドウ イシイ サイトウ サカモト エンドウ アオキ フジイ ニシムラ フクダ オオタ ミウラ フジワラ オカモト マツダ ナカガワ ナカノ".split()
MEI = "ハナコ ユウキ ハルト ミオ ソウタ ユイ リク アオイ ハルカ ケンタ サクラ ダイスケ メグミ ショウタ アヤ タクミ ナナミ リョウ マイ コウキ ユミ ケイコ ヒロシ マサト エミ ヨウコ タロウ カズキ ミサキ ユウナ ジュンコ ゴロウ".split()
OLD, NEW = [f"S{i:02d}" for i in range(1, 7)], [f"S{i:02d}" for i in range(7, 13)]

# 全角カナ → 半角カナ（NFKC の逆。濁点・半濁点は 2 文字になる）
HALF = {}
for c in map(chr, range(0xFF66, 0xFF9E)):
    HALF.setdefault(unicodedata.normalize("NFKC", c), c)
    for mark in "ﾞﾟ":
        f = unicodedata.normalize("NFKC", c + mark)
        if len(f) == 1:
            HALF.setdefault(f, c + mark)
ZEN = str.maketrans("0123456789-()", "０１２３４５６７８９－（）")


def half(s):
    return "".join(HALF.get(ch, " " if ch == " " else ch) for ch in s)


def phone_digits(r, landline=False):
    if landline:
        return "0" + r.choice(["422", "424", "425", "426"]) + "0" + f"{r.randrange(10**5):05d}"
    return "0" + r.choice(["70", "80", "90", "90", "90"]) + "0" + f"{r.randrange(10**7):07d}"


def hyphen(p):
    return f"{p[:3]}-{p[3:7]}-{p[7:]}" if len(p) == 11 else f"{p[:4]}-{p[4:6]}-{p[6:]}"


def pos_phone(r, p):
    """店員が申込書から入力した電話番号（書き方がばらばら）"""
    h = hyphen(p)
    k = r.random()
    if k < 0.50:
        return h
    if k < 0.66:
        return p
    if k < 0.76:
        return h.replace("-", "ー")  # 長音の「ー」
    if k < 0.86:
        return h.replace("-", " ")
    if k < 0.92:
        a, b = h.split("-", 1)
        return f"({a}){b}"
    return h.translate(ZEN)  # 全角


def pos_kana(r, sei, mei, store):
    k = r.random()
    if store in OLD and k < 0.7:
        return half(f"{sei} {mei}")  # 古いレジは半角カナ
    if k < 0.85:
        return f"{sei}　{mei}"  # 全角スペース
    if k < 0.93:
        return f"{sei}{mei}"
    return f"{sei} {mei}"


def issued(d, store):
    if store == "HQ":
        return d.strftime("%Y%m%d")
    return d.strftime("%Y/%m/%d") if store in OLD else d.isoformat()


def rand_day(r, a, b):
    return a + dt.timedelta(days=r.randrange((b - a).days + 1))


def rand_ts(r, d, hours):
    """日本時間の d の hours 時台のどこか → UTC の TIMESTAMP の文字列"""
    local = dt.datetime.combine(d, dt.time(r.choice(hours), r.randrange(60), r.randrange(60)))
    return (local - dt.timedelta(hours=9)).strftime("%Y-%m-%d %H:%M:%S+00")


def main():
    r = random.Random(20261105)
    SEED.mkdir(exist_ok=True)
    people = []  # (sei, mei, phone)
    while len(people) < 24000:
        if r.random() < 0.06:  # 家の電話を家族で使っている
            sei, tel = r.choice(SEI), phone_digits(r, landline=True)
            for mei in r.sample(MEI, r.choice([2, 2, 3])):
                people.append((sei, mei, tel))
        else:
            people.append((r.choice(SEI), r.choice(MEI), phone_digits(r)))

    members, cards, links = [], [], []
    for i, (sei, mei, tel) in enumerate(people):
        k = r.random()
        has_ec, has_pos = k < 0.65, k >= 0.30
        mid = None
        if has_ec:
            mid = f"M{100001 + len(members)}"
            created = rand_day(r, dt.date(2020, 4, 1), END)
            members.append([mid, f"{sei} {mei}", tel, f"user{i + 1:05d}@example.invalid", rand_ts(r, created, range(7, 24))])
        if has_pos:
            store = r.choice(OLD + NEW)
            day = rand_day(r, dt.date(2019, 1, 1), END)
            no = f"2{r.randrange(10**12):012d}"
            cards.append([no, store, pos_kana(r, sei, mei, store), pos_phone(r, tel), issued(day, store)])
            if r.random() < 0.03:  # なくして本部で再発行（同じ人の 2 枚目）
                day2 = rand_day(r, day, END)
                no2 = f"2{r.randrange(10**12):012d}"
                cards.append([no2, "HQ", f"{sei}　{mei}", pos_phone(r, tel), issued(day2, "HQ")])
            if mid and r.random() < 0.3:  # アプリでカードを連携（本人が確かめた組）
                links.append([no, mid, rand_ts(r, rand_day(r, dt.date(2024, 6, 1), END), range(8, 23))])

    orders, sales = [], []
    for m in members:
        created = dt.datetime.strptime(m[4][:10], "%Y-%m-%d").date()
        if r.random() < 0.4:
            continue
        for _ in range(r.choice([1, 1, 2, 2, 3, 4, 6, 8])):
            d = rand_day(r, max(START, created), END)
            status = "cancelled" if r.random() < 0.03 else "shipped"
            orders.append([f"E{len(orders) + 5000001}", m[0], rand_ts(r, d, range(0, 24)), r.randrange(120, 1800) * 10, status])
    for c in cards:
        if r.random() < 0.3:
            continue
        for _ in range(r.choice([1, 2, 3, 4, 6, 8, 12, 18])):
            d = rand_day(r, START, END)
            store = c[1] if c[1] != "HQ" and r.random() < 0.85 else r.choice(OLD + NEW)
            sales.append([f"R{len(sales) + 70000001}", store, c[0], rand_ts(r, d, range(10, 21)), r.randrange(30, 900) * 10])
    for _ in range(60000):  # カードを出さなかった買い物
        d = rand_day(r, START, END)
        sales.append([f"R{len(sales) + 70000001}", r.choice(OLD + NEW), "", rand_ts(r, d, range(10, 21)), r.randrange(30, 600) * 10])
    sales.sort(key=lambda s: s[3])
    for s, i in zip(sales, range(70000001, 70000001 + len(sales))):
        s[0] = f"R{i}"

    files = {
        "ec_members.csv": (["member_id", "name_kana", "phone", "email", "created_at"], members),
        "ec_orders.csv": (["order_id", "member_id", "ordered_at", "amount", "status"], orders),
        "card_links.csv": (["card_no", "member_id", "linked_at"], links),
        "pos_cards.csv": (["card_no", "store_code", "name_kana", "phone", "issued_on"], cards),
        "pos_sales.csv": (["receipt_no", "store_code", "card_no", "sold_at", "amount"], sales),
    }
    for name, (head, rows) in files.items():
        with open(SEED / name, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f)
            w.writerow(head)
            w.writerows(rows)
        print(f"seed/{name:<16}{len(rows):>9,} 行")


if __name__ == "__main__":
    main()
