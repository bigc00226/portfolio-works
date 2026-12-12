"""The MySQL dump of the fictional 基幹システム (mihon_core) of みほん生活館 — a fictional household-goods chain (12 stores +
the online store). Everything is generated from a fixed seed; no real company, store, product or person.

  python make_dump.py OUT.sql

Written in mysqldump 8.0's format (header, DROP/CREATE TABLE, LOCK TABLES, extended INSERTs of up to ~1 MB per line).
The orders' times are DATETIME in Japan time (the wall clock of the stores, no time zone — as the 基幹 stores them).
shipped_at is DATETIME NOT NULL DEFAULT '0000-00-00 00:00:00' (an old schema allowing zero dates): the online orders not
yet shipped keep the zero date. daily_closing is the 基幹's own daily closing (日次締め): the sales of each store and day,
counted by the Japan-time date.
"""
import datetime as dt
import random
import sys

R = random.Random(20261101)
START, END = dt.date(2024, 11, 1), dt.date(2026, 10, 31)

STORES = [
    ("S01", "みほん生活館 本店", 1.35), ("S02", "みほん生活館 駅前店", 1.2), ("S03", "みほん生活館 北町店", 0.9),
    ("S04", "みほん生活館 南町店", 0.85), ("S05", "みほん生活館 東通り店", 1.0), ("S06", "みほん生活館 西口店", 0.8),
    ("S07", "みほん生活館 港町店", 0.75), ("S08", "みほん生活館 中央店", 1.1), ("S09", "みほん生活館 桜通り店", 0.7),
    ("S10", "みほん生活館 緑ヶ丘店", 0.65), ("S11", "みほん生活館 川辺店", 0.6), ("S12", "みほん生活館 丘の上店", 0.55),
    ("EC", "みほん生活館 オンラインストア", 2.6),
]
CATS = {
    "キッチン": ["ステンレス水切りかご", "木製まな板", "シリコンへら", "計量カップ", "保存容器 3 点セット", "片手鍋 16cm", "ふきん 5 枚組"],
    "収納": ["積み重ねボックス", "ファイルケース", "布の収納かご", "スリムワゴン", "吊り下げラック", "引き出しケース"],
    "寝具": ["綿の枕カバー", "ガーゼケット", "敷きパッド", "そば殻まくら", "掛けふとんカバー"],
    "バス": ["綿のバスタオル", "珪藻土バスマット", "詰め替えボトル", "湯おけ", "ボディタオル"],
    "文具": ["方眼ノート", "ゲルインクペン", "マスキングテープ", "クリアホルダー 10 枚", "卓上カレンダー"],
    "掃除": ["ほうきとちりとり", "マイクロファイバークロス", "フロアワイパー", "隙間ブラシ", "ごみ箱 20L"],
    "食器": ["白磁の平皿", "飯碗", "木の汁椀", "グラス 2 個組", "カトラリーセット"],
    "照明": ["LED デスクライト", "クリップライト", "ペンダントライト", "電球 2 個入り"],
    "インテリア": ["クッションカバー", "ラグ 130×190", "フォトフレーム", "掛け時計", "観葉植物（フェイク）"],
}
VARIANTS = ["", "（白）", "（グレー）", "（ナチュラル）", "（ネイビー）", " S", " M", " L"]


def products():
    out, n = [], 0
    for cat, names in CATS.items():
        for name in names:
            for v in R.sample(VARIANTS, R.randint(2, 5)):
                n += 1
                price = R.choice([220, 330, 440, 550, 770, 990, 1100, 1320, 1650, 1980, 2200, 2750, 3300, 3850, 4950, 6600, 8800, 12800])
                out.append((f"P{n:05d}", f"{name}{v}", cat, price, R.random() ** 2))
    return out


PRODUCTS = products()
WEIGHTS = [p[4] + 0.02 for p in PRODUCTS]


def store_hour(code):
    if code == "EC":  # online: all day, evening peak
        return R.choices(range(24), weights=[3, 2, 1, 1, 1, 1, 1, 2, 3, 4, 5, 5, 6, 6, 5, 5, 5, 6, 7, 9, 11, 13, 12, 8])[0]
    return R.choices(range(10, 21), weights=[4, 6, 8, 7, 6, 6, 7, 8, 9, 8, 5])[0]


def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("\\", "\\\\").replace("'", "\\'") + "'"


def main(out_path):
    orders, items, closing = [], [], []
    oid, iid = 1000000, 5000000
    d = START
    while d <= END:
        wk = 1.45 if d.weekday() >= 5 else 1.0
        season = 1.25 if d.month in (3, 4, 12) else 1.0
        for code, _, scale in STORES:
            n = max(0, int(R.gauss(36 * scale * wk * season, 5)))
            tot, cnt = 0, 0
            for _ in range(n):
                oid += 1
                t = dt.datetime(d.year, d.month, d.day, store_hour(code), R.randint(0, 59), R.randint(0, 59))
                lines = R.choices(range(1, 6), weights=[38, 30, 18, 9, 5])[0]
                amount = 0
                for p in R.choices(PRODUCTS, weights=WEIGHTS, k=lines):
                    iid += 1
                    qty = R.choices([1, 2, 3, 4], weights=[78, 15, 5, 2])[0]
                    amount += p[3] * qty
                    items.append((iid, oid, p[0], qty, p[3]))
                member = R.randint(10001, 68000) if R.random() < 0.62 else None
                status = "COMPLETED"
                shipped = "0000-00-00 00:00:00"
                if code == "EC":
                    if d >= END - dt.timedelta(days=2) and R.random() < 0.6:
                        status = "PAID"  # not shipped yet: the zero date stays
                    else:
                        s = t + dt.timedelta(hours=R.randint(14, 40))
                        shipped = s.strftime("%Y-%m-%d %H:%M:%S")
                else:
                    shipped = t.strftime("%Y-%m-%d %H:%M:%S")  # handed over at the counter
                cancel = R.random() < 0.012
                if cancel:
                    status = "CANCELLED"
                orders.append((oid, code, t.strftime("%Y-%m-%d %H:%M:%S"), member, amount, status, shipped))
                if not cancel:
                    tot += amount
                    cnt += 1
            closing.append((d.isoformat(), code, cnt, tot))
        d += dt.timedelta(days=1)

    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        w = f.write
        w("-- MySQL dump 10.13  Distrib 8.0.40, for Linux (x86_64)\n--\n-- Host: 10.10.0.5    Database: mihon_core\n")
        w("-- ------------------------------------------------------\n-- Server version\t8.0.40\n\n")
        for line in [
            "/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;",
            "/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;",
            "/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;",
            "/*!50503 SET NAMES utf8mb4 */;",
            "/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;",
            "/*!40103 SET TIME_ZONE='+00:00' */;",
            "/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;",
            "/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;",
            "/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;",
            "/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;",
        ]:
            w(line + "\n")

        def table(name, ddl, rows):
            w(f"\n--\n-- Table structure for table `{name}`\n--\n\nDROP TABLE IF EXISTS `{name}`;\n")
            w("/*!40101 SET @saved_cs_client     = @@character_set_client */;\n/*!50503 SET character_set_client = utf8mb4 */;\n")
            w(ddl + "\n/*!40101 SET character_set_client = @saved_cs_client */;\n")
            w(f"\n--\n-- Dumping data for table `{name}`\n--\n\nLOCK TABLES `{name}` WRITE;\n/*!40000 ALTER TABLE `{name}` DISABLE KEYS */;\n")
            buf, size = [], 0
            for r in rows:
                s = "(" + ",".join(q(v) for v in r) + ")"
                if buf and size + len(s) > 1_000_000:
                    w(f"INSERT INTO `{name}` VALUES " + ",".join(buf) + ";\n")
                    buf, size = [], 0
                buf.append(s)
                size += len(s) + 1
            if buf:
                w(f"INSERT INTO `{name}` VALUES " + ",".join(buf) + ";\n")
            w(f"/*!40000 ALTER TABLE `{name}` ENABLE KEYS */;\nUNLOCK TABLES;\n")

        table("stores", """CREATE TABLE `stores` (
  `store_code` varchar(8) NOT NULL,
  `store_name` varchar(64) NOT NULL,
  `is_online` tinyint(1) NOT NULL DEFAULT '0',
  `opened_on` date NOT NULL,
  PRIMARY KEY (`store_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;""",
              [(c, n, 1 if c == "EC" else 0, "2018-04-01" if c in ("S01", "S02", "EC") else f"20{19 + i % 5}-{(i % 9) + 1:02d}-01") for i, (c, n, _) in enumerate(STORES)])
        table("products", """CREATE TABLE `products` (
  `product_code` varchar(12) NOT NULL,
  `product_name` varchar(128) NOT NULL,
  `category` varchar(32) NOT NULL,
  `unit_price` int NOT NULL COMMENT '税込',
  PRIMARY KEY (`product_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;""", [p[:4] for p in PRODUCTS])
        table("orders", f"""CREATE TABLE `orders` (
  `order_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `store_code` varchar(8) NOT NULL,
  `ordered_at` datetime NOT NULL COMMENT '受注日時（日本時間）',
  `member_id` int DEFAULT NULL,
  `total_amount` int NOT NULL COMMENT '税込',
  `status` varchar(16) NOT NULL,
  `shipped_at` datetime NOT NULL DEFAULT '0000-00-00 00:00:00',
  PRIMARY KEY (`order_id`),
  KEY `idx_orders_store_date` (`store_code`,`ordered_at`)
) ENGINE=InnoDB AUTO_INCREMENT={oid + 1} DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;""", orders)
        table("order_items", f"""CREATE TABLE `order_items` (
  `item_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint unsigned NOT NULL,
  `product_code` varchar(12) NOT NULL,
  `qty` int NOT NULL,
  `unit_price` int NOT NULL COMMENT '税込',
  PRIMARY KEY (`item_id`),
  KEY `idx_items_order` (`order_id`)
) ENGINE=InnoDB AUTO_INCREMENT={iid + 1} DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;""", items)
        table("daily_closing", """CREATE TABLE `daily_closing` (
  `business_date` date NOT NULL,
  `store_code` varchar(8) NOT NULL,
  `order_count` int NOT NULL,
  `total_amount` bigint NOT NULL COMMENT '税込・キャンセル除く',
  PRIMARY KEY (`business_date`,`store_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;""", closing)
        for line in [
            "/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;", "", "/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;",
            "/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;", "/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;",
            "/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;", "/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;",
            "/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;", "/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;", "",
            "-- Dump completed on 2026-11-01  3:10:42",
        ]:
            w(line + "\n")
    print(f"orders {len(orders):,}  items {len(items):,}  products {len(PRODUCTS)}  closing {len(closing):,}")


if __name__ == "__main__":
    main(sys.argv[1])
