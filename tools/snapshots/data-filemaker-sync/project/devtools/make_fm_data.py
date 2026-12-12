"""開発用の FileMaker のデータ（すべて架空）：法人営業の見積ファイル mihon_houjin の 3 つのテーブルとレイアウト。

  python devtools/make_fm_data.py            → data/fms/mihon_houjin.json（tools/fms_local.py が読む）

テーブル：取引先・見積・見積明細（見積番号で見積につながる）。見積の「合計金額」は FileMaker の計算フィールド
（Sum ( 見積明細::金額 )）、明細の「金額」は 数量 × 単価。レイアウト：取引先_API・見積_API（ポータル「明細」）・明細_API。
"""
import argparse
import datetime as dt
import json
import random
from collections import Counter
from pathlib import Path

PLACES = ["浦和", "大宮", "川越", "所沢", "船橋", "柏", "松戸", "千葉", "横浜", "川崎", "町田", "八王子", "立川", "府中",
          "吉祥寺", "練馬", "板橋", "北千住", "錦糸町", "蒲田"]
KINDS = [("ホテル", "宿泊"), ("旅館", "宿泊"), ("歯科クリニック", "医療"), ("内科クリニック", "医療"), ("整骨院", "医療"),
         ("保育園", "教育"), ("幼稚園", "教育"), ("学習塾", "教育"), ("不動産管理", "不動産"), ("介護センター", "介護"),
         ("スポーツクラブ", "サービス"), ("美容室", "サービス"), ("カフェ", "飲食"), ("食堂", "飲食"), ("商事", "卸・小売")]
PREF = {"浦和": "埼玉県", "大宮": "埼玉県", "川越": "埼玉県", "所沢": "埼玉県", "船橋": "千葉県", "柏": "千葉県", "松戸": "千葉県",
        "千葉": "千葉県", "横浜": "神奈川県", "川崎": "神奈川県"}
REPS = ["佐藤", "高橋", "田中", "伊藤", "渡辺", "小林"]
ITEMS = [  # 商品コードの頭・品名・単価
    ("KT", "フェイスタオル", ["白", "生成り", "グレー", "ネイビー"], 280), ("KT", "バスタオル", ["白", "生成り", "グレー"], 980),
    ("KT", "ハンドタオル", ["白", "ピンク", "ブルー"], 190), ("KC", "キッチンペーパー 12ロール", [""], 1180),
    ("KC", "食器用洗剤 詰め替え 2L", [""], 860), ("KC", "スポンジ 10個入", ["黄", "緑"], 420), ("ST", "ボールペン 50本", ["黒", "赤", "青"], 2400),
    ("ST", "A4 コピー用紙 500枚", [""], 520), ("ST", "クリアファイル 100枚", ["透明", "青"], 1450), ("SN", "ハンドソープ 詰め替え 4L", [""], 2100),
    ("SN", "アルコール除菌 5L", [""], 3800), ("SN", "ペーパータオル 40束", [""], 6200), ("SN", "ゴミ袋 45L 100枚", ["透明", "黒"], 940),
    ("BD", "スリッパ", ["グレー", "ベージュ", "紺"], 640), ("BD", "まくらカバー", ["白", "生成り"], 720), ("BD", "シーツ シングル", ["白"], 1680),
    ("BD", "掛け布団カバー", ["白", "グレー"], 2980), ("BD", "バスマット", ["白", "グレー", "茶"], 1280), ("LV", "ハンガー 10本", ["白", "黒"], 880),
    ("LV", "ランドリーバッグ", ["白", "グレー"], 560), ("LV", "収納ボックス", ["白", "ベージュ"], 1380), ("LV", "折りたたみ傘", ["黒", "紺"], 1580),
]


def catalog():
    out = []
    for i, (head, name, colors, price) in enumerate(ITEMS):
        for j, c in enumerate(colors):
            out.append((f"{head}-{1000 + i * 37 + j}", f"{name} {c}".strip(), price))
    return out


def weekdays(start, end):
    d = start
    while d <= end:
        if d.weekday() < 5:
            yield d
        d += dt.timedelta(days=1)


def build(out=Path("data/fms/mihon_houjin.json"), seed=20261112, quotes=1248, big=(63, 82, 118)):
    rnd = random.Random(seed)
    cat = catalog()
    customers, seen = [], set()
    while len(customers) < 64:
        place, (kind, industry) = rnd.choice(PLACES), rnd.choice(KINDS)
        name = f"見本{kind}{place}" if kind not in ("商事",) else f"見本{place}{kind}"
        if name in seen:
            continue
        seen.add(name)
        customers.append({"取引先ID": f"C-{len(customers) + 1:04d}", "会社名": name, "業種": industry, "都道府県": PREF.get(place, "東京都")})

    hotels = [c["取引先ID"] for c in customers if c["業種"] == "宿泊"][:3]  # 開業・改装の一括注文はホテル・旅館
    days = list(weekdays(dt.date(2025, 11, 4), dt.date(2026, 11, 11)))
    dates = sorted(rnd.choice(days) for _ in range(quotes))
    big_at = {quotes // 3: big[0], quotes // 3 * 2 + 5: big[1], quotes - 40: big[2]}
    heads, lines, per_month = [], [], {}
    for i, d in enumerate(dates):
        ym = d.strftime("%y%m")
        per_month[ym] = per_month.get(ym, 0) + 1
        no = f"Q{ym}-{per_month[ym]:03d}"
        age = (dt.date(2026, 11, 11) - d).days
        status = "作成中" if age < 6 and rnd.random() < 0.6 else rnd.choices(["受注", "失注", "提出済み"], [36, 26, 38 if age < 45 else 8])[0]
        n = big_at.get(i) or max(1, min(40, int(rnd.expovariate(1 / 11)) + 1))
        if n <= 40:
            items = rnd.sample(cat, n)
        else:  # 開業・改装の一括注文：階ごとに行を分ける
            items = []
            for floor in range(2, 99):
                k = min(rnd.randint(18, 30), n - len(items))
                items += [(code, f"{name}（{floor}F 客室用）", price) for code, name, price in rnd.sample(cat, k)]
                if len(items) == n:
                    break
        for ln, (code, name, price) in enumerate(items, 1):
            qty = rnd.choice([5, 10, 10, 12, 20, 24, 30, 50, 100]) if n < 60 else rnd.choice([20, 40, 60, 80, 120])
            lines.append({"明細ID": f"L-{len(lines) + 1:06d}", "見積番号": no, "行番号": ln, "商品コード": code, "商品名": name, "数量": qty, "単価": price})
        heads.append({"見積番号": no, "取引先ID": rnd.choice(customers)["取引先ID"] if i not in big_at else hotels[list(big_at).index(i)],
                      "見積日": d.isoformat(), "有効期限": "" if status == "作成中" else (d + dt.timedelta(days=30)).isoformat(),
                      "担当者": rnd.choice(REPS), "状態": status})

    data = {
        "database": "mihon_houjin",
        "accounts": {"api_sync": "dev-only-password"},
        "tables": {"取引先": customers, "見積": heads, "見積明細": lines},
        "calc": {"見積明細": {"金額": "数量 * 単価"}, "見積": {"合計金額": "Sum ( 見積明細::金額 )"}},
        "layouts": {
            "取引先_API": {"table": "取引先", "fields": ["取引先ID", "会社名", "業種", "都道府県"]},
            "見積_API": {"table": "見積", "fields": ["見積番号", "取引先ID", "見積日", "有効期限", "担当者", "状態", "合計金額"],
                        "portals": {"明細": {"table": "見積明細", "key": "見積番号",
                                             "fields": ["明細ID", "行番号", "商品コード", "商品名", "数量", "単価", "金額"]}}},
            "明細_API": {"table": "見積明細", "fields": ["明細ID", "見積番号", "行番号", "商品コード", "商品名", "数量", "単価", "金額"]},
        },
        "dates": {"見積": ["見積日", "有効期限"]},
    }
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    return data


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/fms/mihon_houjin.json")
    a = ap.parse_args()
    d = build(Path(a.out))
    t = d["tables"]
    per_quote = Counter(l["見積番号"] for l in t["見積明細"])
    many = sum(1 for n in per_quote.values() if n > 50)
    print(f"FileMaker のデータ（架空）→ {a.out}")
    print(f"  取引先 {len(t['取引先']):,} 件・見積 {len(t['見積']):,} 件（{t['見積'][0]['見積日']}〜{t['見積'][-1]['見積日']}）・"
          f"見積明細 {len(t['見積明細']):,} 件（明細が 50 行を超える見積 {many} 件）")


if __name__ == "__main__":
    main()
