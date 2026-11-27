"""注意する条項の目印：GiNZA の係り受けのルール（法的な助言ではない。人が読んで確かめる条項を示すだけ）"""
from .mask import nlp

CHECKS = {
    "no_cap": "損害賠償の上限なし",
    "one_sided": "一方的な解除",
    "auto_renewal": "自動更新",
    "subcontract": "承諾なしの再委託",
    "jurisdiction": "専属的合意管轄",
}


def negated(tok):
    """述語が打ち消されているか：〜ない・〜ず（述語にかかる助動詞）と 〜てはならない。〜なければならない（義務）は打ち消しではない"""
    for c in tok.children:
        fixed = {f.lemma_ for f in c.children if f.dep_ == "fixed"}
        if c.dep_ == "aux" and c.lemma_ in ("ない", "ず", "ぬ") and "なる" not in fixed:
            return True
        if c.dep_ == "mark" and c.lemma_ == "て" and {"なる", "ない"} <= fixed:
            return True
    return False


def preds(doc, words):
    """その言葉が述語（動詞）として使われているところ。「再委託」は 再（複合語）＋ 委託 に分かれる"""
    out = []
    for t in doc:
        pre = "".join(c.text for c in t.children if c.dep_ == "compound" and c.i < t.i)
        if t.pos_ == "VERB" and (t.lemma_ in words or pre + t.lemma_ in words):
            out.append(t)
    return out


def subject(tok):
    """述語の主語（「甲は」「甲又は乙は」の部分）の言葉"""
    for c in tok.children:
        if c.dep_ == "nsubj":
            return {w.text for w in c.subtree}
    return set()


def unilateral(doc):
    """片方だけで解除できる言い方：いつでも・催告を要せず・理由を問わず"""
    for t in doc:
        if t.lemma_ == "いつ" and any(c.lemma_ == "も" for c in t.children):
            return True
        if t.lemma_ in ("要する", "問う") and any(c.lemma_ == "ず" for c in t.children):
            return True
    return False


def check(text):
    doc = nlp()(text)
    lemmas = {t.lemma_ for t in doc}
    found = []
    if any(not negated(t) for t in preds(doc, {"賠償"})) and not lemmas & {"上限", "限度"}:
        found.append("no_cap")
    if any(not negated(t) and not {"甲", "乙"} <= subject(t) for t in preds(doc, {"解除"})) and unilateral(doc):
        found.append("one_sided")
    if any(not negated(t) for t in preds(doc, {"更新", "延長"})) and lemmas & {"自動", "自動的", "同一", "同様"}:
        found.append("auto_renewal")
    if any(not negated(t) for t in preds(doc, {"再委託"})) and "承諾" not in lemmas:
        found.append("subcontract")
    if lemmas & {"専属", "専属的"}:
        found.append("jurisdiction")
    return found
