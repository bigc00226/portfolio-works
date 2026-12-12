"""The fictional files the suppliers send in the data-gcs-ingest video (written for the video, not part of the project).

  python make_samples.py OUT_DIR     → OUT_DIR/sup-a/asn_20261114.csv, sup-a/asn_20261115.csv, sup-b/asn_20261115.csv

sup-a (tableware): UTF-8, LF. 11/14: 120 rows, all valid. 11/15: 118 rows; three were edited by hand in Excel —
rows 37 and 81 have the delivery date as 2026/11/18, row 102 has the JAN code as 2.11E+12 (as Excel shows it).
sup-b (towels): the supplier's ERP output as is — Shift_JIS (cp932), CRLF, 80 rows, all valid.
JAN codes start with 2 (in-store codes, never a real product); PO numbers PO-YYMMDDnn.
"""
import csv
import io
import random
import sys
from pathlib import Path

A_ITEMS = ["白磁 マグカップ 330ml", "白磁 平皿 21cm", "白磁 深皿 18cm", "粉引 飯碗 小", "粉引 湯のみ", "耐熱ガラス 保存容器 500ml",
           "耐熱ガラス 保存容器 800ml", "木製 カッティングボード M", "ステンレス 計量スプーン 4本組", "土鍋 6号", "箸 天然木 23cm",
           "琺瑯 ミルクパン 14cm", "ガラス タンブラー 270ml", "ステンレス ボウル 21cm", "竹 せいろ 18cm", "片口 小鉢"]
B_ITEMS = ["フェイスタオル 綿100% グレー", "フェイスタオル 綿100% 生成り", "バスタオル ネイビー", "バスタオル 生成り",
           "ハンドタオル 3枚組", "ガーゼケット シングル", "枕カバー 43×63 生成り", "敷きパッド シングル", "バスマット 珪藻土 M",
           "フェイスタオル 白 2枚組"]
HEAD = ["発注番号", "JANコード", "品名", "数量", "納品予定日", "納品先"]


def jan(i: int, seed: int) -> str:
    """in-store JAN (prefix 2) with a valid check digit"""
    body = f"2{seed:02d}{i:09d}"[:12]
    s = sum(int(d) * (3 if k % 2 else 1) for k, d in enumerate(body))
    return body + str((10 - s % 10) % 10)


def rows(rng: random.Random, items: list[str], seed: int, day: str, n: int, dates: list[str]):
    codes = {it: jan(100 + k * 7, seed) for k, it in enumerate(items)}
    out = []
    for i in range(n):
        it = rng.choice(items)
        po = f"PO-{day}{1 + i // 12:02d}"
        out.append([po, codes[it], it, str(rng.choice([6, 12, 12, 24, 24, 36, 48])), rng.choice(dates), f"S{rng.randint(1, 12):03d}"])
    return out


def text(head, body, eol):
    buf = io.StringIO(newline="")
    w = csv.writer(buf, lineterminator=eol)
    w.writerow(head)
    w.writerows(body)
    return buf.getvalue()


def main():
    out = Path(sys.argv[1])
    rng = random.Random(20261115)
    a14 = rows(rng, A_ITEMS, 11, "261114", 120, ["2026-11-17", "2026-11-18", "2026-11-19"])
    a15 = rows(rng, A_ITEMS, 11, "261115", 118, ["2026-11-18", "2026-11-19", "2026-11-20"])
    a15[37 - 2][4] = "2026/11/18"  # file row 37 (row 1 is the header)
    a15[81 - 2][4] = "2026/11/18"
    a15[102 - 2][1] = f"{int(a15[102 - 2][1]):.2E}"  # 2110000001148 → 2.11E+12（Excel の表示のまま保存）
    b15 = rows(rng, B_ITEMS, 12, "261115", 80, ["2026-11-18", "2026-11-19", "2026-11-20"])
    for p, t, enc in [("sup-a/asn_20261114.csv", text(HEAD, a14, "\n"), "utf-8"),
                      ("sup-a/asn_20261115.csv", text(HEAD, a15, "\n"), "utf-8"),
                      ("sup-b/asn_20261115.csv", text(HEAD, b15, "\r\n"), "cp932")]:
        f = out / p
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(t.encode(enc))
        print(p, len(t.encode(enc)), "bytes")


if __name__ == "__main__":
    main()
