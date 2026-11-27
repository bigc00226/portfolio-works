"""個人情報のマスキング：GiNZA の固有表現（人名・組織・日付・金額）＋ ルール（電話番号・住所・口座番号・金額）

    python -m contract.mask data/contracts/web_seisaku.txt   隠した契約書を表示
"""
import re
import sys
from functools import lru_cache
from pathlib import Path

import spacy

ENTS = {"Person": "人名", "Company": "組織", "Corporation_Other": "組織", "Organization_Other": "組織",
        "Date": "日付", "Money": "金額"}
NUM = "0-9０-９〇一二三四五六七八九十"
RULES = [
    ("電話", re.compile(r"[0０][0-9０-９]{1,4}[-－‐−][0-9０-９]{1,4}[-－‐−][0-9０-９]{3,4}")),
    ("住所", re.compile(rf"(?:北海道|東京都|京都府|大阪府|[^\s　、。]{{2,3}}県)[^\s　、。]{{1,20}}?[{NUM}]+(?:丁目|番地|番|号)(?:[{NUM}]+(?:番地|番|号))*")),
    ("組織", re.compile(r"(?:株式会社|合同会社)[^\s　、。（）「」]+|[ァ-ヶー一-龠][ァ-ヶー一-龠ぁ-ん]*?(?:株式会社|合同会社|信用金庫|銀行)")),
    ("口座", re.compile(r"(?:普通預金|普通|当座)[ 　]*([0-9０-９]{6,8})")),
    ("金額", re.compile(r"金[〇一二三四五六七八九十百千万億壱弐参拾萬]+円")),
]


@lru_cache(maxsize=1)
def nlp():
    return spacy.load("ja_ginza")


def find(text):
    """隠す範囲 [(開始, 終了, 種類)]：固有表現とルールの両方。重なる範囲はつなげ、種類はルールのほうを使う"""
    spans = [(e.start_char, e.end_char, ENTS[e.label_], 1) for e in nlp()(text).ents if e.label_ in ENTS]
    for kind, rx in RULES:
        for m in rx.finditer(text):
            s, e = m.span(1 if rx.groups else 0)
            spans.append((s, e, kind, 0))
    out = []
    for s, e, k, rule in sorted(spans):
        if out and s < out[-1][1]:
            ps, pe, pk, prule = out[-1]
            out[-1] = (ps, max(pe, e), k if rule < prule else pk, min(rule, prule))
        else:
            out.append((s, e, k, rule))
    return [(s, e, k) for s, e, k, _ in out]


def mask(text, spans=None):
    """隠した文：範囲を［種類］に置き換える"""
    out, last = [], 0
    for s, e, k in find(text) if spans is None else spans:
        out.append(text[last:s] + f"［{k}］")
        last = e
    return "".join(out) + text[last:]


def main(paths):
    for path in paths:
        print(mask(Path(path).read_text(encoding="utf-8")))


if __name__ == "__main__":
    main(sys.argv[1:])
