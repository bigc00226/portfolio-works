"""係り受けを見る：python -m contract.parse "文"   （語・原形・品詞・係り受けの種類 → かかり先）"""
import sys

from .mask import nlp


def pad(s, width):
    return s + " " * max(0, width - sum(2 if ord(c) > 0x2E80 else 1 for c in s))


for t in nlp()(sys.argv[1]):
    print(f"{t.i:>3}  {pad(t.text, 10)}{pad(t.lemma_, 10)}{t.pos_:<6} {t.dep_:<8} → {t.head.i:>2} {t.head.text}")
