"""条項の分割：第◯条 → 項（「2 」「２　」）→ 号（「（1）」「一　」）

    python -m contract.split      data/contracts の契約書を分けて、条の番号を確かめる
"""
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

CONTRACTS = Path(__file__).resolve().parent.parent / "data" / "contracts"
FW = str.maketrans("０１２３４５６７８９", "0123456789")
KANJI = {"〇": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}
UNIT = {"十": 10, "百": 100, "千": 1000}
ARTICLE = re.compile(r"^第([0-9０-９〇一二三四五六七八九十百千]+)条(?:（(.+?)）)?\s*(.*)$")
PARAGRAPH = re.compile(r"^([0-9０-９]+)[ 　]+(.+)$")
ITEM = re.compile(r"^(?:[（(]([0-9０-９]+)[）)]|([一二三四五六七八九十]+)[ 　])\s*(.+)$")
END = re.compile(r"^[0-9０-９]{4}年")   # 署名の日付から後は条ではない


@dataclass
class Item:
    no: int
    text: str


@dataclass
class Paragraph:
    no: int
    text: str
    items: list = field(default_factory=list)

    def full(self):
        return self.text + "".join(i.text for i in self.items)


@dataclass
class Article:
    no: int
    title: str
    paragraphs: list = field(default_factory=list)


def to_int(s):
    """算用数字（全角も）と漢数字（十二・二十一・百 …）を数に"""
    if s[0] not in KANJI and s[0] not in UNIT:
        return int(s.translate(FW))
    total, n = 0, 0
    for c in s:
        if c in KANJI:
            n = KANJI[c]
        else:
            total += (n or 1) * UNIT[c]
            n = 0
    return total + n


def split(text):
    """契約書の本文 → 条のリスト（前文と、署名の日付から後は含めない）"""
    arts = []
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        if END.match(line) and arts:
            break
        if m := ARTICLE.match(line):
            arts.append(Article(to_int(m[1]), m[2] or ""))
            if m[3]:
                arts[-1].paragraphs.append(Paragraph(1, m[3]))
        elif not arts:
            continue
        elif p := PARAGRAPH.match(line):
            arts[-1].paragraphs.append(Paragraph(to_int(p[1]), p[2]))
        elif (i := ITEM.match(line)) and arts[-1].paragraphs:
            arts[-1].paragraphs[-1].items.append(Item(to_int(i[1] or i[2]), i[3]))
        elif not arts[-1].paragraphs:
            arts[-1].paragraphs.append(Paragraph(1, line))
        else:
            arts[-1].paragraphs[-1].text += line
    return arts


def gaps(arts):
    """条の番号が 1 から順に並んでいるか"""
    return [f"条の番号が飛んでいる：第{a.no}条 → 第{b.no}条" for a, b in zip(arts, arts[1:]) if b.no != a.no + 1]


def main(paths):
    for path in paths or sorted(CONTRACTS.glob("*.txt")):
        arts = split(Path(path).read_text(encoding="utf-8"))
        n_p = sum(len(a.paragraphs) for a in arts)
        n_i = sum(len(p.items) for a in arts for p in a.paragraphs)
        print(f"{Path(path).name:<18} {len(arts):>2} 条 {n_p:>3} 項 {n_i:>2} 号  第{arts[0].no}条〜第{arts[-1].no}条")
        for w in gaps(arts):
            print(f"  ⚠ {w}")


if __name__ == "__main__":
    main(sys.argv[1:])
