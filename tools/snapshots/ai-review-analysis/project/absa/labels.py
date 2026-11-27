"""観点とラベル：観点ごとに「肯定 +」「否定 -」の 2 つ（どちらも 0 なら、その観点には触れていない）"""

ASPECTS = ["保湿", "香り", "刺激", "使用感", "価格", "容器"]
LABELS = [a + s for a in ASPECTS for s in "+-"]  # 保湿+ 保湿- 香り+ … の 12 個


def parse(s):
    """「保湿+ 香り-」→ {"保湿+", "香り-"}"""
    out = set((s or "").split())
    bad = out - set(LABELS)
    if bad:
        raise ValueError(f"知らないラベル: {sorted(bad)}")
    return out


def to_vector(labels):
    return [1.0 if l in labels else 0.0 for l in LABELS]


def show(labels):
    return " ".join(l for l in LABELS if l in labels) or "（なし）"
